using System.Net;
using EasyVault.Server.Extensions;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.AspNetCore.TestHost;

namespace EasyVault.Tests
{
    public class RequestProtectionTests
    {
        private const string ProxyAddress = "192.0.2.10";
        private const string ClientAddress = "198.51.100.20";
        private const string VaultV1Path = "/api/v1/vault/example";
        private const string VaultV2Path = "/api/v2/vault/example";
        private const string SecretPath = "/api/v1/vault/secrets/example";

        [TestCase(null, "127.0.0.1", "127.0.0.1")]
        [TestCase(ProxyAddress, "192.0.2.11", "192.0.2.11")]
        [TestCase(ProxyAddress, "::ffff:192.0.2.10", ClientAddress)]
        [TestCase("192.0.2.0/28", ProxyAddress, ClientAddress)]
        [TestCase("::1", "::1", ClientAddress)]
        public async Task ClientAddressUsesForwardingOnlyFromConfiguredProxies(
            string? trustedProxies, string peerAddress, string expectedAddress)
        {
            await using WebApplication app = await StartAppAsync(trustedProxies);

            HttpContext response = await SendAsync(app, VaultV1Path, peerAddress, ClientAddress);

            Assert.That(response.Response.Headers["Client-Address"].ToString(), Is.EqualTo(expectedAddress));
        }

        [Test]
        public async Task ForwardingStopsAtFirstUntrustedPeer()
        {
            await using WebApplication app = await StartAppAsync($"{ProxyAddress}, 192.0.2.12");

            HttpContext response = await SendAsync(app, VaultV1Path, ProxyAddress, $"203.0.113.30, {ClientAddress}, 192.0.2.12");

            Assert.That(response.Response.Headers["Client-Address"].ToString(), Is.EqualTo(ClientAddress));
        }

        [Test]
        public async Task VaultOperationsShareLimitAcrossMethodsAndVersions()
        {
            await using WebApplication app = await StartAppAsync(ProxyAddress);

            HttpContext first = await SendAsync(app, VaultV1Path, ProxyAddress, ClientAddress);
            HttpContext second = await SendAsync(app, VaultV2Path, ProxyAddress, ClientAddress, HttpMethods.Post);
            HttpContext limited = await SendAsync(app, VaultV1Path, ProxyAddress, ClientAddress);
            HttpContext otherClient = await SendAsync(app, VaultV1Path, ProxyAddress, "198.51.100.21");
            HttpContext secret = await SendAsync(app, SecretPath, ProxyAddress, ClientAddress);
            HttpContext secretLimited = await SendAsync(app, SecretPath, ProxyAddress, ClientAddress);
            HttpContext health = await SendAsync(app, "/health", ProxyAddress, ClientAddress);

            using (Assert.EnterMultipleScope())
            {
                Assert.That(first.Response.StatusCode, Is.EqualTo(StatusCodes.Status204NoContent));
                Assert.That(second.Response.StatusCode, Is.EqualTo(StatusCodes.Status204NoContent));
                Assert.That(limited.Response.StatusCode, Is.EqualTo(StatusCodes.Status429TooManyRequests));
                Assert.That(otherClient.Response.StatusCode, Is.EqualTo(StatusCodes.Status204NoContent));
                Assert.That(secret.Response.StatusCode, Is.EqualTo(StatusCodes.Status204NoContent));
                Assert.That(secretLimited.Response.StatusCode, Is.EqualTo(StatusCodes.Status429TooManyRequests));
                Assert.That(health.Response.StatusCode, Is.EqualTo(StatusCodes.Status204NoContent));
            }
        }

        [Test]
        public async Task UntrustedForwardingDoesNotChangeTheRateLimitPartition()
        {
            await using WebApplication app = await StartAppAsync(ProxyAddress);

            HttpContext first = await SendAsync(app, SecretPath, "192.0.2.11", ClientAddress);
            HttpContext second = await SendAsync(app, SecretPath, "192.0.2.11", "198.51.100.21");

            Assert.That(first.Response.StatusCode, Is.EqualTo(StatusCodes.Status204NoContent));
            Assert.That(second.Response.StatusCode, Is.EqualTo(StatusCodes.Status429TooManyRequests));
        }

        private static async Task<WebApplication> StartAppAsync(string? trustedProxies)
        {
            WebApplicationBuilder builder = WebApplication.CreateSlimBuilder();
            builder.WebHost.UseTestServer();
            builder.Configuration["TRUSTED_PROXIES"] = trustedProxies;
            builder.Configuration["RateLimit:VaultRequestsPerMinute"] = "2";
            builder.Configuration["RateLimit:SecretRequestsPerMinute"] = "1";
            builder.Services.AddTrustedProxies(builder.Configuration);
            builder.Services.AddVaultRateLimiting(builder.Configuration);

            WebApplication app = builder.Build();
            app.UseForwardedHeaders();
            app.UseRouting();
            app.UseRateLimiter();
            app.MapGet(VaultV1Path, GetClientAddress).RequireRateLimiting(VaultRateLimiting.ManagementPolicy);
            app.MapPost(VaultV2Path, GetClientAddress).RequireRateLimiting(VaultRateLimiting.ManagementPolicy);
            app.MapGet(SecretPath, GetClientAddress).RequireRateLimiting(VaultRateLimiting.SecretReadPolicy);
            app.MapGet("/health", GetClientAddress);
            await app.StartAsync();
            return app;
        }

        private static Task GetClientAddress(HttpContext context)
        {
            context.Response.Headers["Client-Address"] = context.GetClientAddress();
            context.Response.StatusCode = StatusCodes.Status204NoContent;
            return Task.CompletedTask;
        }

        private static Task<HttpContext> SendAsync(WebApplication app, string path, string peerAddress,
            string forwardedFor, string method = "GET")
        {
            return app.GetTestServer().SendAsync(context =>
            {
                context.Connection.RemoteIpAddress = IPAddress.Parse(peerAddress);
                context.Request.Method = method;
                context.Request.Path = path;
                context.Request.Headers[ForwardedHeadersDefaults.XForwardedForHeaderName] = forwardedFor;
                context.Request.Headers["CF-Connecting-IP"] = "203.0.113.31";
                context.Request.Headers["X-Real-IP"] = "203.0.113.32";
            });
        }
    }
}
