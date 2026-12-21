using EasyExtensions.Mediator;
using EasyVault.Server.Requests;
using System.Text.Json;

namespace EasyVault.Server.Services
{
    public class BootstrapVaultHostedService(
        IConfiguration configuration,
        IServiceScopeFactory serviceScopeFactory,
        ILogger<BootstrapVaultHostedService> logger) : IHostedService
    {
        private const string BootstrapSecretConfigurationKey = "BOOTSTRAP_SECRET";
        private const string RegistrationKeysFileConfigurationKey = "VAULT_REGISTRATION_KEYS_FILE";

        public async Task StartAsync(CancellationToken cancellationToken)
        {
            string? bootstrapSecret = configuration[BootstrapSecretConfigurationKey];
            string? keysFile = configuration[RegistrationKeysFileConfigurationKey];
            await using AsyncServiceScope scope = serviceScopeFactory.CreateAsyncScope();
            ISender sender = scope.ServiceProvider.GetRequiredService<ISender>();

            if (!string.IsNullOrWhiteSpace(keysFile))
            {
                await using FileStream file = File.OpenRead(keysFile);
                string[]? keys = await JsonSerializer.DeserializeAsync<string[]>(file, cancellationToken: cancellationToken);
                if (keys is null || keys.Any(string.IsNullOrWhiteSpace))
                {
                    throw new InvalidOperationException($"{RegistrationKeysFileConfigurationKey} must contain a JSON array of nonempty master keys.");
                }

                if (!string.IsNullOrWhiteSpace(bootstrapSecret))
                {
                    keys = [.. keys, bootstrapSecret];
                }

                if (await sender.Send(new RegisterVaultHistory(keys), cancellationToken))
                {
                    logger.LogInformation("Vault history registration completed.");
                }
                else
                {
                    logger.LogWarning("Vault history registration is pending because some vault master keys were not supplied.");
                }
            }

            if (string.IsNullOrWhiteSpace(bootstrapSecret))
            {
                logger.LogInformation("Automatic vault unsealing skipped: {ConfigurationKey} is unset or blank.",
                    BootstrapSecretConfigurationKey);
                return;
            }

            OpenVaultResult result = await sender.Send(new OpenVault(bootstrapSecret), cancellationToken);
            if (result.PublishedCount == 0)
            {
                logger.LogWarning("No stored secrets match {ConfigurationKey}. The vault remains sealed.",
                    BootstrapSecretConfigurationKey);
                return;
            }

            if (result.PublishedCount == 0)
            {
                logger.LogWarning("Automatic unsealing found no entries reserved for this vault in the key registry.");
                return;
            }

            logger.LogInformation(
                "Vault unsealed from {ConfigurationKey} with {SecretCount} secret entries.",
                BootstrapSecretConfigurationKey,
                result.PublishedCount);
        }

        public Task StopAsync(CancellationToken cancellationToken)
        {
            return Task.CompletedTask;
        }
    }
}
