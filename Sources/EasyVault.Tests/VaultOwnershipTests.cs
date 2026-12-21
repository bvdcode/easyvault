using EasyVault.Server.Database;
using EasyVault.Server.Models;
using EasyVault.Server.Requests;
using EasyVault.Server.Services;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace EasyVault.Tests
{
    public class VaultOwnershipTests
    {
        private string _file = null!;
        private DbContextOptions<AppDbContext> _options = null!;
        private MemoryVaultService _cache = null!;

        [SetUp]
        public async Task Initialize()
        {
            _file = Path.GetTempFileName();
            _options = new DbContextOptionsBuilder<AppDbContext>()
                .UseSqlite(new SqliteConnectionStringBuilder { DataSource = _file, Pooling = false }.ToString()).Options;
            _cache = new();
            await using AppDbContext database = new(_options);
            await database.Database.MigrateAsync();
        }

        [TearDown]
        public void Cleanup() => File.Delete(_file);

        [Test]
        public async Task OwnerCanUpdateWhileForeignBatchIsRejectedInFull()
        {
            VaultSecret first = Entry();
            VaultSecret second = Entry();
            Assert.That(await Save("owner", first, second), Is.EqualTo(VaultOperationStatus.Success));
            VaultSecret updated = Entry(first.KeyId, "updated");
            Assert.That(await Save("owner", updated, second), Is.EqualTo(VaultOperationStatus.Success));
            VaultSecret unclaimed = Entry();
            Assert.That(await Save("other", unclaimed, Entry(first.KeyId)), Is.EqualTo(VaultOperationStatus.KeyIdConflict));
            Assert.That(_cache.GetSecrets(first.KeyId)!.AppName, Is.EqualTo("updated"));
            Assert.That(_cache.GetSecrets(unclaimed.KeyId), Is.Null);
            await using AppDbContext database = new(_options);
            Assert.That(await database.Vaults.CountAsync(), Is.EqualTo(2));
            Assert.That(await database.SecretKeyClaims.CountAsync(), Is.EqualTo(2));
            Assert.That(await Save("third", unclaimed), Is.EqualTo(VaultOperationStatus.Success));
        }

        [Test]
        public async Task RemovedIdStaysReservedThroughRestart()
        {
            VaultSecret removed = Entry();
            VaultSecret retained = Entry();
            await Save("owner", retained, removed);
            await Save("owner", retained);
            Assert.That(_cache.GetSecrets(removed.KeyId), Is.Null);
            _cache = new();
            Assert.That(await Save("other", removed), Is.EqualTo(VaultOperationStatus.KeyIdConflict));
            Assert.That(_cache.IsSealed, Is.True);
            Assert.That((await Open("owner")).Secrets.Single().KeyId, Is.EqualTo(retained.KeyId));
            Assert.That(await Save("owner", removed), Is.EqualTo(VaultOperationStatus.Success));
        }

        [Test]
        public async Task ConcurrentFirstClaimsHaveOnlyOneOwner()
        {
            Guid id = Guid.NewGuid();
            Task<VaultOperationStatus>[] saves = Enumerable.Range(0, 6)
                .Select(i => Task.Run(() => Save(i.ToString(), Entry(id, i.ToString())))).ToArray();
            VaultOperationStatus[] results = await Task.WhenAll(saves);
            Assert.That(results.Count(s => s == VaultOperationStatus.Success), Is.EqualTo(1));
            Assert.That(results.Count(s => s == VaultOperationStatus.KeyIdConflict), Is.EqualTo(5));
            Assert.That(_cache.GetSecrets(id)!.AppName, Is.EqualTo(Array.IndexOf(results, VaultOperationStatus.Success).ToString()));
        }

        [Test]
        public async Task LegacyHistoryReservesOldIdsBeforeAllowingNewClaims()
        {
            VaultSecret historical = Entry();
            VaultSecret current = Entry();
            VaultSecret anotherOwner = Entry();
            await AddLegacy("original", historical);
            await AddLegacy("original", current);
            await AddLegacy("another", anotherOwner);

            Assert.That(await Save("stranger", current), Is.EqualTo(VaultOperationStatus.RegistrationPending));
            Assert.That(_cache.IsSealed, Is.True);
            OpenVaultResult opened = await Open("original");
            Assert.That(opened.Secrets.Single().KeyId, Is.EqualTo(current.KeyId));
            Assert.That(_cache.GetSecrets(historical.KeyId), Is.Null);
            Assert.That(await Save("stranger", historical), Is.EqualTo(VaultOperationStatus.KeyIdConflict));
            Assert.That(await Save("original", current), Is.EqualTo(VaultOperationStatus.Success));
            Assert.That(await Save("original", anotherOwner), Is.EqualTo(VaultOperationStatus.RegistrationPending));
            Assert.That((await Open("another")).Status, Is.EqualTo(VaultOperationStatus.Success));
            Assert.That(await Save("stranger", Entry()), Is.EqualTo(VaultOperationStatus.Success));
        }

        [Test]
        public async Task ConflictingLegacySnapshotIsNeverPublished()
        {
            VaultSecret secret = Entry();
            await AddLegacy("one", secret);
            await AddLegacy("two", Entry(secret.KeyId, "conflict"));
            Assert.That((await Open("one")).Status, Is.EqualTo(VaultOperationStatus.Success));
            OpenVaultResult second = await Open("two");
            Assert.That(second.Status, Is.EqualTo(VaultOperationStatus.Success));
            Assert.That(second.Secrets, Is.Empty);
            Assert.That(await Save("two", Entry()), Is.EqualTo(VaultOperationStatus.Success));
            Assert.That(_cache.GetSecrets(secret.KeyId)!.AppName, Is.EqualTo(secret.AppName));
        }

        private static VaultSecret Entry(Guid? id = null, string name = "test") => new()
        {
            KeyId = id ?? Guid.NewGuid(), AppName = name, Values = new() { ["test"] = name }
        };

        private async Task AddLegacy(string key, VaultSecret secret)
        {
            await using AppDbContext database = new(_options);
            Vault snapshot = new();
            snapshot.EncryptSecrets(key, [secret]);
            database.Vaults.Add(snapshot);
            await database.SaveChangesAsync();
        }

        private async Task<OpenVaultResult> Open(string key)
        {
            await using AppDbContext database = new(_options);
            return await new VaultOperations(database, _cache).Handle(new OpenVault(key), CancellationToken.None);
        }

        private async Task<VaultOperationStatus> Save(string key, params VaultSecret[] secrets)
        {
            await using AppDbContext database = new(_options);
            return await new VaultOperations(database, _cache).Handle(new SaveVault(key, secrets, "localhost", "test"), CancellationToken.None);
        }
    }
}
