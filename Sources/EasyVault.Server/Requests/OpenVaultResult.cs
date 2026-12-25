using EasyVault.Server.Models;

namespace EasyVault.Server.Requests
{
    public record OpenVaultResult(VaultOperationStatus Status, VaultSecret[] Secrets, int PublishedCount, Guid Version);
}
