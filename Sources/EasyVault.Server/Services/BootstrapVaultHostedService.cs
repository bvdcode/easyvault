using EasyExtensions.Mediator;
using EasyVault.Server.Requests;

namespace EasyVault.Server.Services
{
    public class BootstrapVaultHostedService(
        IConfiguration configuration,
        IServiceScopeFactory serviceScopeFactory,
        ILogger<BootstrapVaultHostedService> logger) : IHostedService
    {
        private const string BootstrapSecretConfigurationKey = "BOOTSTRAP_SECRET";

        public async Task StartAsync(CancellationToken cancellationToken)
        {
            string? bootstrapSecret = configuration[BootstrapSecretConfigurationKey];
            if (string.IsNullOrWhiteSpace(bootstrapSecret))
            {
                logger.LogInformation("Automatic vault unsealing skipped: {ConfigurationKey} is unset or blank.",
                    BootstrapSecretConfigurationKey);
                return;
            }

            await using AsyncServiceScope scope = serviceScopeFactory.CreateAsyncScope();
            ISender sender = scope.ServiceProvider.GetRequiredService<ISender>();
            OpenVaultResult result = await sender.Send(new OpenVault(bootstrapSecret), cancellationToken);
            if (result.Status == VaultOperationStatus.KeyIdConflict)
            {
                logger.LogError("Automatic unsealing stopped because a key ID belongs to another vault.");
                return;
            }
            if (result.Secrets.Length == 0)
            {
                logger.LogWarning("No stored secrets match {ConfigurationKey}. The vault remains sealed.",
                    BootstrapSecretConfigurationKey);
                return;
            }

            logger.LogInformation(
                "Vault unsealed from {ConfigurationKey} with {SecretCount} secret entries.",
                BootstrapSecretConfigurationKey,
                result.Secrets.Length);
        }

        public Task StopAsync(CancellationToken cancellationToken)
        {
            return Task.CompletedTask;
        }
    }
}
