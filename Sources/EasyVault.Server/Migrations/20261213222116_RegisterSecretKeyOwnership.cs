using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace EasyVault.Server.Migrations
{
    /// <inheritdoc />
    public partial class RegisterSecretKeyOwnership : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "key_ids_registered",
                table: "vaults",
                type: "INTEGER",
                nullable: false,
                defaultValue: false);

            migrationBuilder.CreateTable(
                name: "secret_key_claims",
                columns: table => new
                {
                    id = table.Column<Guid>(type: "TEXT", nullable: false),
                    key_id_hash = table.Column<byte[]>(type: "BLOB", nullable: false),
                    owner_key_hash = table.Column<string>(type: "TEXT", nullable: false),
                    created_at = table.Column<DateTime>(type: "TEXT", nullable: false),
                    updated_at = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_secret_key_claims", x => x.id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_secret_key_claims_key_id_hash",
                table: "secret_key_claims",
                column: "key_id_hash",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "secret_key_claims");

            migrationBuilder.DropColumn(
                name: "key_ids_registered",
                table: "vaults");
        }
    }
}
