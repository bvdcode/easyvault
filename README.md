[![CI](https://github.com/bvdcode/EasyVault/actions/workflows/publish-release.yml/badge.svg)](https://github.com/bvdcode/EasyVault/actions/workflows/publish-release.yml)
[![Docker Pulls](https://img.shields.io/docker/pulls/bvdcode/easyvault)](https://hub.docker.com/r/bvdcode/easyvault)
[![Image Size](https://img.shields.io/docker/image-size/bvdcode/easyvault/latest)](https://hub.docker.com/r/bvdcode/easyvault/tags)
[![CodeFactor](https://www.codefactor.io/repository/github/bvdcode/EasyVault/badge)](https://www.codefactor.io/repository/github/bvdcode/EasyVault)
[![Nuget](https://img.shields.io/nuget/dt/EasyVault?color=%239100ff)](https://www.nuget.org/packages/EasyVault/)
[![GitHub Actions Workflow Status](https://img.shields.io/github/actions/workflow/status/bvdcode/EasyVault/.github%2Fworkflows%2Fpublish-release.yml)](https://github.com/bvdcode/EasyVault/actions)
[![NuGet version (EasyVault)](https://img.shields.io/nuget/v/EasyVault.svg?label=stable)](https://www.nuget.org/packages/EasyVault/)

# EasyVault

> Live: [vault.splidex.com](https://vault.splidex.com) - The key you enter will encrypt your secrets (Easy)

Lightweight, self‑contained Zero-Trust secrets service — a single Docker image with a built‑in Web UI. Run the container, open the UI, enter any encryption key and manage secrets without extra setup.

## What's inside

- Single image, built‑in UI (served from the same server at `/`).
- AES‑256 (PBKDF2‑SHA256) at rest; only a SHA‑512 of the password is stored.
- Per‑secret IP and User‑Agent allowlists support exact matches and `*` wildcards. IP rules also accept IPv4 and IPv6 CIDR networks.
- SQLite by default; migrations apply automatically.
- Health check at `/api/v1/health`.
- Minimal .NET SDK (Dictionary or typed mapping).

## Quick start (UI‑first)

### Docker Hub (recommended)

Pull and run with persistence:

```powershell
docker pull bvdcode/easyvault:latest
docker run --name easyvault -p 8080:8080 -v easyvault_data:/data -d bvdcode/easyvault:latest
# UI: http://localhost:8080
```

Or with Docker Compose (Traefik example):

```yaml
services:
  vault:
    image: bvdcode/easyvault:latest
    restart: always
    # if you don't have Traefik:
    # ports:
    # - "8080:8080"
    volumes:
      - /data/vault:/data
    labels:
      - "traefik.enable=true"
      - "traefik.http.routers.vault.rule=Host(`vault.${ROOT_DOMAIN}`)"
```

Open the Web UI at your domain (e.g., https://vault.${ROOT_DOMAIN}) and manage secrets from the UI.

In Docker (locally):

```powershell
### From source (optional)

```powershell
# Build the image from this repo
docker build -t easyvault:local -f .\Sources\EasyVault.Server\Dockerfile .\Sources

# Run locally
docker run --name easyvault -p 8080:8080 -v easyvault_data:/data easyvault:local
# UI: http://localhost:8080
```
```

Local run without Docker (optional):

```powershell
cd .\Sources\EasyVault.Server
dotnet run
```

By default the server listens on `8080`. The UI is available at `/`. DB path: `/data/easyvault.db` (for Docker).

## Configuration (optional)

Settings in `Sources/EasyVault.Server/appsettings.json`:

```json
{
  "SqliteConnectionString": "Data Source=/data/easyvault.db;Cache=Shared;Foreign Keys=True;Pooling=True;Mode=ReadWriteCreate;"
}
```

You can override these with ASP.NET Core environment variables.

### Trusted proxies

Set `TRUSTED_PROXIES` to a comma-separated list of proxy IP addresses or CIDR
ranges, for example `172.30.0.2,fd00:30::2`. Use the addresses that EasyVault
sees for the proxies, such as Traefik's address on the container network.
EasyVault uses `X-Forwarded-For` through the configured proxy hops. Configure
these proxies to append the actual connecting peer and trust upstream headers
only from your own proxies. If you configure a CIDR range, reserve it for
trusted proxy peers. When `TRUSTED_PROXIES` is unset, EasyVault uses the
connection address. `CF-Connecting-IP` and `X-Real-IP` are ignored.

### Automatic unsealing

Set `BOOTSTRAP_SECRET` to the vault encryption key to unseal the latest matching
stored vault automatically when the server starts. Without this variable, the
vault keeps the default manual-unseal behavior.

```powershell
docker run --name easyvault -p 8080:8080 -v easyvault_data:/data `
  -e BOOTSTRAP_SECRET="<your-vault-key>" `
  -d bvdcode/easyvault:latest
```

Provide the value at runtime through your deployment's secret management. The
server does not log the value. Automatic unsealing makes secret retrieval
endpoints ready after startup; the Web UI still requires the encryption key to
view or edit the vault.

## API (brief)

1. Open the vault with `GET /api/v1/vault/{password}`. This returns the latest
   entries and unseals the in-memory cache. Keep the response `ETag` together
   with those entries, even when opening an empty vault.

2. Create or update the vault using the exact `ETag` (including quotes) in
   `If-Match`. The UI handles this automatically.

```
POST /api/v1/vault/{password}
If-Match: "<version from ETag>"
Content-Type: application/json

[
  {
    "keyId": "b7c1e6b6-4321-4c9c-1234-0bb2d6bf9b4a",
    "appName": "MyApp",
    "values": { "DB_PASSWORD": "supersecret", "API_TOKEN": "abcdef" },
    "allowedAddresses": ["127.0.0.1", "10.0.*", "172.16.0.0/12", "2001:db8::/48"],
    "allowedUserAgents": ["PostmanRuntime", "MyService/*"]
  }
]
```

   A successful save returns a new `ETag` for the next edit. A missing
   `If-Match` returns HTTP 428. A stale version returns HTTP 412 and leaves
   the vault unchanged. Fetch the current entries and reconcile your edits
   before saving again. These rules apply to both v1 and v2.

3. Get secrets by `keyId` (allowed by IP/UA; vault must be unsealed, the UI handles unseal):

```
GET /api/v1/vault/secrets/{keyId}?format=json|plain
```

- `format=json` — returns `{ "KEY": "VALUE" }`.
- `format=plain` — returns strings like `KEY=VALUE`.

A key ID is reserved for the master key that created it, including after removal
from the vault. A save containing an ID owned by another vault returns HTTP
`409` and rejects the entire snapshot.

When upgrading an existing database, open each vault once with its original
master key. Automatic unsealing also registers that vault. This reserves IDs
from its encrypted history. Until all old vaults have been opened, saving new
IDs returns HTTP `503`; registered IDs can still be read and updated.

## .NET SDK (optional)

Client usage example:

```csharp
using EasyVault.SDK;

var client = new EasyVaultClient("http://localhost:8080", new Guid("b7c1e6b6-1234-4c9c-4321-0bb2d6bf9b4a"));

// Key-value dictionary
var map = client.GetSecrets();

// Typed mapping by property names (case-insensitive)
var typed = client.GetSecrets<MySecrets>();

public class MySecrets
{
    public string DB_PASSWORD { get; set; } = string.Empty;
    public string API_TOKEN { get; set; } = string.Empty;
}
```

## Development

- Server: `Sources/EasyVault.Server` — ASP.NET Core 9.0, SQLite.
- Web client (optional): `Sources/easyvault.client` — Vite + React.
- Tests: `Sources/EasyVault.Tests`.

```powershell
cd .\Sources
dotnet build
dotnet test

# frontend (optional)
cd .\easyvault.client; npm i; npm run dev
```

## License

MIT. See [LICENSE](LICENSE) file.
