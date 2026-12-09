using System.Threading.RateLimiting;

namespace EasyVault.Server.Extensions
{
    public static class VaultRateLimiting
    {
        public const string ManagementPolicy = "vault-management";
        public const string SecretReadPolicy = "secret-read";
        private const string ManagementLimitKey = "RateLimit:VaultRequestsPerMinute";
        private const string SecretReadLimitKey = "RateLimit:SecretRequestsPerMinute";

        public static IServiceCollection AddVaultRateLimiting(this IServiceCollection services, IConfiguration configuration)
        {
            int managementLimit = GetLimit(configuration, ManagementLimitKey);
            int secretReadLimit = GetLimit(configuration, SecretReadLimitKey);

            return services.AddRateLimiter(options =>
            {
                options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
                options.AddPolicy(ManagementPolicy, context => CreatePartition(context, managementLimit));
                options.AddPolicy(SecretReadPolicy, context => CreatePartition(context, secretReadLimit));
            });
        }

        private static int GetLimit(IConfiguration configuration, string key)
        {
            int limit = configuration.GetValue<int>(key);
            if (limit <= 0)
            {
                throw new InvalidOperationException($"{key} must be a positive integer.");
            }

            return limit;
        }

        private static RateLimitPartition<string> CreatePartition(HttpContext context, int limit)
        {
            return RateLimitPartition.GetSlidingWindowLimiter(context.GetClientAddress(), _ => new SlidingWindowRateLimiterOptions
            {
                PermitLimit = limit,
                Window = TimeSpan.FromMinutes(1),
                SegmentsPerWindow = 6,
                QueueLimit = 0
            });
        }
    }
}
