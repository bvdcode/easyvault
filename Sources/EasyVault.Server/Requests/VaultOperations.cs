using EasyExtensions.Extensions;
using EasyExtensions.Mediator;
using EasyVault.Server.Database;
using EasyVault.Server.Models;
using EasyVault.Server.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace EasyVault.Server.Requests
{
    public class VaultOperations(AppDbContext database, IVault cache) :
        IRequestHandler<OpenVault, OpenVaultResult>, IRequestHandler<SaveVault, VaultOperationStatus>
    {
        // Publish committed snapshots to this process in the same order as their database transactions.
        private static readonly SemaphoreSlim PublicationGate = new(1, 1);

        public async Task<OpenVaultResult> Handle(OpenVault request, CancellationToken token)
        {
            string key = request.Key;
            string owner = key.Sha512();
            await PublicationGate.WaitAsync(token);
            try
            {
                await using IDbContextTransaction transaction = await database.Database.BeginTransactionAsync(token);
                Vault? latest = await database.Vaults.AsNoTracking()
                    .Where(v => v.SecretKeyHashSha512 == owner)
                    .OrderByDescending(v => v.CreatedAt)
                    .ThenByDescending(v => v.Id)
                    .FirstOrDefaultAsync(token);
                if (latest is null)
                {
                    return new(VaultOperationStatus.Success, []);
                }

                VaultKeyRegistry registry = new(database, owner);
                if (!await registry.RegisterHistoryAsync(key, token))
                {
                    return new(VaultOperationStatus.KeyIdConflict, []);
                }

                VaultSecret[] secrets = latest.DecryptSecrets(key).ToArray();
                await transaction.CommitAsync(token);
                cache.Unseal(owner, secrets);
                return new(VaultOperationStatus.Success, secrets);
            }
            finally
            {
                PublicationGate.Release();
            }
        }

        public async Task<VaultOperationStatus> Handle(SaveVault request, CancellationToken token)
        {
            string owner = request.Key.Sha512();
            await PublicationGate.WaitAsync(token);
            try
            {
                await using IDbContextTransaction transaction = await database.Database.BeginTransactionAsync(token);
                VaultKeyRegistry registry = new(database, owner);
                if (!await registry.RegisterHistoryAsync(request.Key, token))
                {
                    return VaultOperationStatus.KeyIdConflict;
                }

                VaultOperationStatus status = await registry.ReserveAsync(request.Secrets.Select(s => s.KeyId), token);
                if (status != VaultOperationStatus.Success)
                {
                    return status;
                }

                Vault snapshot = new()
                {
                    CreatedFromIpAddress = request.Ip,
                    CreatedFromUserAgent = request.UserAgent,
                    KeyIdsRegistered = true
                };
                snapshot.EncryptSecrets(request.Key, request.Secrets);
                database.Vaults.Add(snapshot);
                await database.SaveChangesAsync(token);
                await transaction.CommitAsync(token);
                cache.Unseal(owner, request.Secrets);
                return VaultOperationStatus.Success;
            }
            finally
            {
                PublicationGate.Release();
            }
        }
    }
}
