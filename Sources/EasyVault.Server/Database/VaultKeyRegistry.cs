using EasyVault.Server.Requests;
using Microsoft.EntityFrameworkCore;
using System.Security.Cryptography;

namespace EasyVault.Server.Database
{
    internal class VaultKeyRegistry(AppDbContext database, string owner)
    {
        public async Task<bool> RegisterHistoryAsync(string key, CancellationToken token)
        {
            var history = database.Vaults.Where(v => !v.KeyIdsRegistered && v.SecretKeyHashSha512 == owner);
            HashSet<Guid> ids = [];
            await foreach (Vault snapshot in history.AsNoTracking().AsAsyncEnumerable().WithCancellation(token))
            {
                ids.UnionWith(snapshot.DecryptSecrets(key).Select(s => s.KeyId));
            }

            if (ids.Count == 0)
            {
                return true;
            }

            VaultOperationStatus status = await ReserveAsync(ids, token, historical: true);
            if (status != VaultOperationStatus.Success)
            {
                return false;
            }

            await database.SaveChangesAsync(token);
            await history.ExecuteUpdateAsync(setters => setters.SetProperty(v => v.KeyIdsRegistered, true), token);
            return true;
        }

        public async Task<VaultOperationStatus> ReserveAsync(IEnumerable<Guid> ids, CancellationToken token, bool historical = false)
        {
            byte[][] hashes = ids.Distinct().Select(id => SHA256.HashData(id.ToByteArray(bigEndian: true))).ToArray();
            var existing = await database.SecretKeyClaims.AsNoTracking()
                .Where(c => hashes.Contains(c.KeyIdHash))
                .Select(c => new { c.KeyIdHash, c.OwnerKeyHash })
                .ToListAsync(token);
            if (existing.Any(c => c.OwnerKeyHash != owner))
            {
                return VaultOperationStatus.KeyIdConflict;
            }

            if (existing.Count == hashes.Length)
            {
                return VaultOperationStatus.Success;
            }

            if (!historical && await database.Vaults.AnyAsync(v => !v.KeyIdsRegistered, token))
            {
                return VaultOperationStatus.RegistrationPending;
            }

            HashSet<string> owned = existing.Select(c => Convert.ToHexString(c.KeyIdHash)).ToHashSet();
            foreach (byte[] hash in hashes)
            {
                if (!owned.Contains(Convert.ToHexString(hash)))
                {
                    database.SecretKeyClaims.Add(new SecretKeyClaim { KeyIdHash = hash, OwnerKeyHash = owner });
                }
            }
            return VaultOperationStatus.Success;
        }
    }
}
