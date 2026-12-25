using System.Text;
using EasyVault.Server.Models;
using Microsoft.AspNetCore.Mvc;
using EasyExtensions.Mediator;
using EasyVault.Server.Requests;
using EasyVault.Server.Database;
using EasyVault.Server.Extensions;
using EasyVault.Server.Services;
using Microsoft.AspNetCore.RateLimiting;
using System.ComponentModel.DataAnnotations;

namespace EasyVault.Server.Controllers
{
    [ApiController]
    public class VaultController(ILogger<VaultController> _logger, AppDbContext _dbContext, IVault _vault, ISender sender) : ControllerBase
    {
        [HttpGet("/api/v1/vault/{key}")]
        [HttpGet("/api/v2/vault/{key}")]
        [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
        [EnableRateLimiting(VaultRateLimiting.ManagementPolicy)]
        public async Task<IActionResult> GetVaultAsync([FromRoute][Required] string key, CancellationToken token)
        {
            string ip = HttpContext.GetClientAddress();
            string userAgent = Request.Headers.UserAgent.ToString() ?? "unknown";
            AccessEvent accessEvent = new()
            {
                IpAddress = ip,
                Route = Request.Path.ToString().Replace(key, new string('*', key.Length)),
                UserAgent = userAgent,
                Method = nameof(GetVaultAsync)
            };
            await _dbContext.AccessEvents.AddAsync(accessEvent);
            await _dbContext.SaveChangesAsync();
            OpenVaultResult result = await sender.Send(new OpenVault(key), token);
            return result.Status switch
            {
                VaultOperationStatus.Success => VersionedOk(result.Version, result.Secrets),
                _ => throw new InvalidOperationException($"Unexpected vault status: {result.Status}.")
            };
        }

        [HttpPost("/api/v1/vault/{key}")]
        [HttpPost("/api/v2/vault/{key}")]
        [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
        [EnableRateLimiting(VaultRateLimiting.ManagementPolicy)]
        public async Task<IActionResult> UpdateVaultAsync([FromRoute][Required] string key, [FromBody] VaultSecret[] secrets, CancellationToken token)
        {
            string ip = HttpContext.GetClientAddress();
            string userAgent = Request.Headers.UserAgent.ToString() ?? "unknown";
            AccessEvent accessEvent = new()
            {
                IpAddress = ip,
                Route = Request.Path.ToString().Replace(key, new string('*', key.Length), StringComparison.InvariantCultureIgnoreCase),
                UserAgent = userAgent,
                Method = nameof(UpdateVaultAsync)
            };
            await _dbContext.AccessEvents.AddAsync(accessEvent);
            await _dbContext.SaveChangesAsync();
            if (string.IsNullOrWhiteSpace(key))
            {
                return BadRequest("Key cannot be null or empty.");
            }
            if (secrets is null || secrets.Length == 0)
            {
                return BadRequest("Secrets cannot be null or empty.");
            }
            foreach (VaultSecret secret in secrets)
            {
                if (string.IsNullOrWhiteSpace(secret.AppName))
                {
                    return BadRequest("AppName cannot be null or empty.");
                }
                if (secret.KeyId == Guid.Empty)
                {
                    return BadRequest("KeyId cannot be empty.");
                }
                if (secret.Values == null || secret.Values.Count == 0)
                {
                    return BadRequest("Values cannot be null or empty.");
                }
                if (secret.AllowedAddresses.Any(rule => rule.Contains('/') && !System.Net.IPNetwork.TryParse(rule, out _)))
                {
                    return BadRequest("Invalid CIDR network in allowed addresses.");
                }
            }
            if (secrets.DistinctBy(s => s.KeyId).Count() != secrets.Length)
            {
                return BadRequest("Key IDs must be unique within a vault.");
            }

            string ifMatch = Request.Headers.IfMatch.ToString();
            if (string.IsNullOrEmpty(ifMatch))
            {
                return Problem(statusCode: StatusCodes.Status428PreconditionRequired,
                    type: "urn:easyvault:version-required",
                    title: "Open the vault and send its ETag in If-Match before saving.");
            }
            if (!Guid.TryParseExact(ifMatch.Trim('"'), "D", out Guid version) || ifMatch != ETag(version))
            {
                return BadRequest("If-Match must contain a single vault ETag.");
            }

            SaveVaultResult result = await sender.Send(new SaveVault(key, secrets, ip, userAgent, version), token);
            return result.Status switch
            {
                VaultOperationStatus.Success => VersionedOk(result.Version, "Vault updated successfully."),
                VaultOperationStatus.VersionConflict => Problem(
                    statusCode: StatusCodes.Status412PreconditionFailed,
                    type: "urn:easyvault:version-conflict",
                    title: "The vault has changed since it was opened. Changes were not saved."),
                VaultOperationStatus.KeyIdConflict => KeyIdConflict(),
                VaultOperationStatus.RegistrationPending => Problem(
                    statusCode: StatusCodes.Status503ServiceUnavailable,
                    type: "urn:easyvault:key-registration-pending",
                    title: "Complete the vault history registration before adding new key IDs."),
                _ => throw new InvalidOperationException($"Unexpected vault status: {result.Status}.")
            };
        }

        [HttpGet("/api/v1/vault/secrets/{keyId}")]
        [HttpGet("/api/v2/vault/secrets/{keyId}")]
        [EnableRateLimiting(VaultRateLimiting.SecretReadPolicy)]
        public async Task<IActionResult> GetSecret(Guid keyId, [FromQuery] string format = "json")
        {
            string ip = HttpContext.GetClientAddress();
            string userAgent = Request.Headers.UserAgent.ToString() ?? "unknown";
            AccessEvent accessEvent = new()
            {
                IpAddress = ip,
                Route = Request.Path.ToString().Replace(keyId.ToString(), new string('*', keyId.ToString().Length)),
                UserAgent = userAgent,
                Method = nameof(GetSecret)
            };
            await _dbContext.AccessEvents.AddAsync(accessEvent);
            await _dbContext.SaveChangesAsync();
            if (_vault.IsSealed)
            {
                _logger.LogWarning("Secret read rejected from {RemoteAddress}: the vault is sealed.", ip);
                return Unauthorized("Vault is sealed. Unseal it first.");
            }
            VaultSecret? result = _vault.GetSecrets(keyId);
            if (result is null || !result.Allows(ip, userAgent))
            {
                _logger.LogWarning("Unauthorized access attempt from {remoteAddress} with user agent {userAgent}",
                    ip, userAgent);
                return Unauthorized();
            }
            _logger.LogInformation("Access granted from {remoteAddress} for {count} values with user agent {userAgent}", 
                ip, result.Values.Count, userAgent);
            if (format == "json")
            {
                return Ok(result.Values);
            }
            else if (format == "plain")
            {
                StringBuilder sb = new();
                foreach (KeyValuePair<string, string> kvp in result.Values)
                {
                    sb.AppendLine($"{kvp.Key}={kvp.Value}");
                }
                return Content(sb.ToString().Trim(), "text/plain");
            }
            else
            {
                return BadRequest("Invalid format specified. Use 'json' or 'plain'.");
            }
        }

        private static string ETag(Guid version) => $"\"{version:D}\"";

        private OkObjectResult VersionedOk(Guid version, object data)
        {
            Response.Headers.ETag = ETag(version);
            Response.Headers.AccessControlExposeHeaders = "ETag";
            return Ok(data);
        }

        private ObjectResult KeyIdConflict() => Problem(
            statusCode: StatusCodes.Status409Conflict,
            type: "urn:easyvault:key-id-conflict",
            title: "A key ID belongs to another vault.");
    }
}
