using Microsoft.EntityFrameworkCore;
using System.ComponentModel.DataAnnotations.Schema;
using EasyExtensions.EntityFrameworkCore.Abstractions;

namespace EasyVault.Server.Database
{
    [Table("secret_key_claims")]
    [Index(nameof(KeyIdHash), IsUnique = true)]
    public class SecretKeyClaim : BaseEntity<Guid>
    {
        [Column("key_id_hash")]
        public required byte[] KeyIdHash { get; init; }

        [Column("owner_key_hash")]
        public string OwnerKeyHash { get; init; } = null!;
    }
}
