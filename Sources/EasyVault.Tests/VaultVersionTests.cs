using EasyVault.Server.Controllers;
using EasyVault.Server.Database;
using EasyVault.Server.Models;
using EasyVault.Server.Requests;
using EasyVault.Server.Services;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;

namespace EasyVault.Tests
{
    public class VaultVersionTests
    {
        [Test]
        public async Task BothRoutesRequireTheCurrentStrongETag()
        {
            const string v1 = "/api/v1/vault/example";
            const string v2 = "/api/v2/vault/example";
            VaultSecret[] entries = [new() { KeyId = Guid.NewGuid(), AppName = "Example", Values = new() { ["token"] = "test" } }];
            await using SqliteConnection connection = new("Data Source=:memory:");
            await connection.OpenAsync();
            WebApplicationBuilder builder = WebApplication.CreateBuilder();
            builder.WebHost.UseTestServer();
            builder.Services.AddControllers().AddApplicationPart(typeof(VaultController).Assembly);
            builder.Services.AddMediator(options => options.RegisterServicesFromAssemblyContaining<OpenVault>());
            builder.Services.AddSingleton<IVault, MemoryVaultService>();
            builder.Services.AddDbContext<AppDbContext>(options => options.UseSqlite(connection));
            await using WebApplication app = builder.Build();
            await using (AsyncServiceScope scope = app.Services.CreateAsyncScope())
            {
                await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.EnsureCreatedAsync();
            }
            app.MapControllers();
            await app.StartAsync();
            using HttpClient client = app.GetTestClient();

            using HttpResponseMessage opened = await client.GetAsync(v1);
            Assert.That(opened.Headers.CacheControl?.NoStore, Is.True);
            Assert.That(opened.Headers.ETag, Is.Not.Null);
            EntityTagHeaderValue original = opened.Headers.ETag!;
            Assert.That(original.IsWeak, Is.False);
            using HttpResponseMessage missing = await client.PostAsJsonAsync(v1, entries);
            Assert.That(missing.StatusCode, Is.EqualTo(HttpStatusCode.PreconditionRequired));
            client.DefaultRequestHeaders.IfMatch.Add(EntityTagHeaderValue.Any);
            using HttpResponseMessage wildcard = await client.PostAsJsonAsync(v2, entries);
            Assert.That(wildcard.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));

            client.DefaultRequestHeaders.IfMatch.Clear();
            client.DefaultRequestHeaders.IfMatch.Add(original);
            using HttpResponseMessage saved = await client.PostAsJsonAsync(v2, entries);
            Assert.That(saved.StatusCode, Is.EqualTo(HttpStatusCode.OK));
            Assert.That(saved.Headers.ETag, Is.Not.Null.And.Not.EqualTo(original));
            using HttpResponseMessage stale = await client.PostAsJsonAsync(v1, entries);
            Assert.That(stale.StatusCode, Is.EqualTo(HttpStatusCode.PreconditionFailed));
            using HttpResponseMessage latest = await client.GetAsync(v2);
            Assert.That(latest.Headers.ETag, Is.EqualTo(saved.Headers.ETag));
        }
    }
}
