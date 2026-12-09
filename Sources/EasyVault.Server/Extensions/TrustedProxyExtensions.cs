using System.Net;
using Microsoft.AspNetCore.HttpOverrides;

namespace EasyVault.Server.Extensions
{
    public static class TrustedProxyExtensions
    {
        private const string ConfigurationKey = "TRUSTED_PROXIES";

        public static IServiceCollection AddTrustedProxies(this IServiceCollection services, IConfiguration configuration)
        {
            string[] proxies = (configuration[ConfigurationKey] ?? string.Empty)
                .Split(',', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries);

            return services.AddOptions<ForwardedHeadersOptions>()
                .PostConfigure(options =>
                {
                    options.KnownProxies.Clear();
                    options.KnownIPNetworks.Clear();
                    options.ForwardedHeaders = ForwardedHeaders.None;

                    foreach (string proxy in proxies)
                    {
                        if (IPAddress.TryParse(proxy, out IPAddress? address))
                        {
                            options.KnownProxies.Add(address);
                        }
                        else if (System.Net.IPNetwork.TryParse(proxy, out System.Net.IPNetwork network) && network.PrefixLength > 0)
                        {
                            options.KnownIPNetworks.Add(network);
                        }
                        else
                        {
                            throw new InvalidOperationException($"{ConfigurationKey} must contain IP addresses or CIDR ranges with a nonzero prefix.");
                        }
                    }

                    if (proxies.Length > 0)
                    {
                        options.ForwardedHeaders = ForwardedHeaders.XForwardedFor;
                        options.ForwardLimit = null;
                    }
                })
                .ValidateOnStart()
                .Services;
        }

        public static string GetClientAddress(this HttpContext context)
        {
            IPAddress? address = context.Connection.RemoteIpAddress;
            if (address is null)
            {
                return "unknown";
            }

            if (address.IsIPv4MappedToIPv6)
            {
                address = address.MapToIPv4();
            }

            return address.ToString();
        }
    }
}
