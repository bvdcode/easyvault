using EasyExtensions.Mediator.Contracts;

namespace EasyVault.Server.Requests
{
    public record RegisterVaultHistory(string[] Keys) : IRequest<bool>;
}
