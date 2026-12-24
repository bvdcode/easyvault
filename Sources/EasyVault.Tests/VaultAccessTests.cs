using EasyVault.Server.Models;

namespace EasyVault.Tests
{
    public class VaultAccessTests
    {
        [TestCase("172.16.0.0/12", "172.16.0.0", true)]
        [TestCase("172.16.0.0/12", "172.31.255.255", true)]
        [TestCase("172.16.0.0/12", "172.15.255.255", false)]
        [TestCase("172.16.0.0/12", "172.32.0.0", false)]
        [TestCase("192.168.1.4/32", "192.168.1.4", true)]
        [TestCase("2001:db8::/48", "2001:db8::2", true)]
        [TestCase("2001:db8::/48", "2001:db8:1::", false)]
        [TestCase("2001:db8::/48", "192.168.1.4", false)]
        [TestCase("10.0.0.0/33", "10.0.0.1", false)]
        [TestCase("10.0.0.0/8", "unknown", false)]
        [TestCase("192.168.*", "192.168.20.1", true)]
        [TestCase("127.0.0.1", "127.0.0.1", true)]
        [TestCase("127.0.0.1", "127.0.0.10", false)]
        public void AddressRulesMatchOnlyExpectedClients(string rule, string address, bool allowed)
        {
            VaultSecret secret = new() { AllowedAddresses = [rule] };
            Assert.That(secret.Allows(address, "client"), Is.EqualTo(allowed));
        }

        [Test]
        public void AddressAndUserAgentMustBothMatch()
        {
            VaultSecret secret = new()
            {
                AllowedAddresses = ["::1", "10.0.0.0/8", "192.168.*"],
                AllowedUserAgents = ["service", "curl/*"]
            };

            Assert.That(secret.Allows("10.1.2.3", "curl/8"), Is.True);
            Assert.That(secret.Allows("::1", "service"), Is.True);
            Assert.That(secret.Allows("192.168.1.1", "service"), Is.True);
            Assert.That(secret.Allows("10.1.2.3", "other"), Is.False);
            Assert.That(secret.Allows("172.16.0.1", "service"), Is.False);
            Assert.That(new VaultSecret().Allows("172.16.0.1", "other"), Is.True);
        }
    }
}
