using EasyExtensions.Mediator.Contracts;

namespace EasyVault.Server.Requests
{
    public record OpenVault(string Key) : IRequest<OpenVaultResult>;
}
