using System.Net;
using System.Text.Json.Serialization;
using System.Text.RegularExpressions;

namespace EasyVault.Server.Models
{
    public class VaultSecret
    {
        [JsonPropertyName("keyId")]
        public Guid KeyId { get; set; }

        [JsonPropertyName("appName")]
        public string AppName { get; set; } = string.Empty;

        [JsonPropertyName("values")]
        public Dictionary<string, string> Values { get; set; } = [];

        [JsonPropertyName("allowedAddresses")]
        public string[] AllowedAddresses { get; set; } = [];

        [JsonPropertyName("allowedUserAgents")]
        public string[] AllowedUserAgents { get; set; } = [];

        public bool Allows(string address, string userAgent)
        {
            return (AllowedAddresses.Length == 0 || AllowedAddresses.Any(rule => MatchesAddress(rule, address)))
                && (AllowedUserAgents.Length == 0 || AllowedUserAgents.Any(rule => Matches(rule, userAgent)));
        }

        private static bool MatchesAddress(string rule, string address)
        {
            if (!rule.Contains('/'))
            {
                return Matches(rule, address);
            }

            return System.Net.IPNetwork.TryParse(rule, out System.Net.IPNetwork network)
                && IPAddress.TryParse(address, out IPAddress? client)
                && network.Contains(client);
        }

        private static bool Matches(string rule, string value)
        {
            if (!rule.Contains('*'))
            {
                return rule == value;
            }

            string pattern = "^" + Regex.Escape(rule).Replace("\\*", ".*") + "$";
            return Regex.IsMatch(value, pattern);
        }
    }
}
