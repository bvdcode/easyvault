using EasyExtensions.Mediator.Contracts;
using EasyVault.Server.Models;

namespace EasyVault.Server.Requests
{
    public record SaveVault(string Key, VaultSecret[] Secrets, string Ip, string UserAgent, Guid ExpectedVersion)
        : IRequest<SaveVaultResult>;
}
