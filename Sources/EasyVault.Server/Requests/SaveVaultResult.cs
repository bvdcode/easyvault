namespace EasyVault.Server.Requests
{
    public record SaveVaultResult(VaultOperationStatus Status, Guid Version = default);
}
