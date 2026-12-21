using EasyExtensions.Extensions;
using EasyVault.Server.Models;
using EasyVault.Server.Requests;
using Microsoft.EntityFrameworkCore;
using System.Security.Cryptography;

namespace EasyVault.Server.Database
{
    internal class VaultKeyRegistry(AppDbContext database)
    {
        // The caller holds a write transaction throughout registration.
        public async Task<bool> RegisterHistoryAsync(IEnumerable<string> keys, CancellationToken token)
        {
            var history = database.Vaults.Where(v => !v.KeyIdsRegistered);
            Dictionary<string, string> keysByOwner = keys.Distinct().ToDictionary(key => key.Sha512());
            if (keysByOwner.Count == 0)
            {
                return true;
            }

            string[] owners = await history
                .Where(snapshot => keysByOwner.Keys.Contains(snapshot.SecretKeyHashSha512))
                .Select(v => v.SecretKeyHashSha512).Distinct().ToArrayAsync(token);
            if (owners.Length == 0)
            {
                return true;
            }

            Dictionary<Guid, string> firstOwners = [];
            await foreach (Vault snapshot in history.AsNoTracking()
                .OrderBy(v => v.CreatedAt).ThenBy(v => v.Id)
                .AsAsyncEnumerable().WithCancellation(token))
            {
                string owner = snapshot.SecretKeyHashSha512;
                if (!keysByOwner.TryGetValue(owner, out string? key))
                {
                    continue;
                }
                foreach (VaultSecret secret in snapshot.DecryptSecrets(key))
                {
                    firstOwners.TryAdd(secret.KeyId, owner);
                }
            }

            byte[][] hashes = firstOwners.Keys.Select(Hash).ToArray();
            Dictionary<string, string> existing = await FindOwnersAsync(hashes, token);
            foreach ((Guid id, string owner) in firstOwners)
            {
                byte[] hash = Hash(id);
                if (!existing.ContainsKey(Convert.ToHexString(hash)))
                {
                    database.SecretKeyClaims.Add(new SecretKeyClaim { KeyIdHash = hash, OwnerKeyHash = owner });
                }
            }

            await database.SaveChangesAsync(token);
            await history.Where(v => owners.Contains(v.SecretKeyHashSha512))
                .ExecuteUpdateAsync(setters => setters.SetProperty(v => v.KeyIdsRegistered, true), token);
            return true;
        }

        public async Task<VaultSecret[]> GetOwnedSecretsAsync(string owner, VaultSecret[] secrets, CancellationToken token)
        {
            byte[][] hashes = secrets.Select(secret => Hash(secret.KeyId)).DistinctBy(Convert.ToHexString).ToArray();
            Dictionary<string, string> existing = await FindOwnersAsync(hashes, token);
            return secrets.Where(secret => existing.GetValueOrDefault(Convert.ToHexString(Hash(secret.KeyId))) == owner)
                .ToArray();
        }

        public async Task<VaultOperationStatus> ReserveAsync(string owner, IEnumerable<Guid> ids, CancellationToken token)
        {
            byte[][] hashes = ids.Distinct().Select(Hash).ToArray();
            Dictionary<string, string> existing = await FindOwnersAsync(hashes, token);
            if (existing.Values.Any(existingOwner => existingOwner != owner))
            {
                return VaultOperationStatus.KeyIdConflict;
            }

            if (existing.Count == hashes.Length)
            {
                return VaultOperationStatus.Success;
            }

            if (await database.Vaults.AnyAsync(v => !v.KeyIdsRegistered, token))
            {
                return VaultOperationStatus.RegistrationPending;
            }

            foreach (byte[] hash in hashes)
            {
                if (!existing.ContainsKey(Convert.ToHexString(hash)))
                {
                    database.SecretKeyClaims.Add(new SecretKeyClaim { KeyIdHash = hash, OwnerKeyHash = owner });
                }
            }

            return VaultOperationStatus.Success;
        }

        private async Task<Dictionary<string, string>> FindOwnersAsync(byte[][] hashes, CancellationToken token)
        {
            Dictionary<string, string> owners = [];
            foreach (byte[][] batch in hashes.Chunk(500))
            {
                var claims = await database.SecretKeyClaims.AsNoTracking()
                    .Where(c => batch.Contains(c.KeyIdHash))
                    .Select(c => new { c.KeyIdHash, c.OwnerKeyHash })
                    .ToListAsync(token);
                foreach (var claim in claims)
                {
                    owners.Add(Convert.ToHexString(claim.KeyIdHash), claim.OwnerKeyHash);
                }
            }

            return owners;
        }

        private static byte[] Hash(Guid id) => SHA256.HashData(id.ToByteArray(bigEndian: true));
    }
}
