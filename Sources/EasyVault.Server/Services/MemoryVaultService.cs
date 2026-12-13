using EasyVault.Server.Models;

namespace EasyVault.Server.Services
{
    public class MemoryVaultService : IVault
    {
        private readonly Dictionary<Guid, VaultSecret> _secrets = [];
        private readonly Dictionary<string, Guid[]> _ownerKeys = [];
        private readonly Lock _lock = new();

        public bool IsSealed
        {
            get
            {
                lock (_lock)
                {
                    return _secrets.Count == 0;
                }
            }
        }

        public VaultSecret? GetSecrets(Guid keyId)
        {
            lock (_lock)
            {
                return _secrets.GetValueOrDefault(keyId);
            }
        }

        public void Unseal(string owner, VaultSecret[] secrets)
        {
            lock (_lock)
            {
                if (_ownerKeys.TryGetValue(owner, out Guid[]? previous))
                {
                    foreach (Guid id in previous)
                    {
                        _secrets.Remove(id);
                    }
                }
                foreach (VaultSecret secret in secrets)
                {
                    _secrets[secret.KeyId] = secret;
                }
                _ownerKeys[owner] = secrets.Select(s => s.KeyId).ToArray();
            }
        }
    }
}
