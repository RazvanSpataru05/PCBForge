using System.Security.Claims;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Options;

namespace PCBForge.backend.Utils
{
    public static class RateLimitPolicies
    {
        public const string Auth = "auth";
        public const string Uploads = "uploads";
    }

    public static class RateLimitingExtensions
    {
        public static IServiceCollection AddAppRateLimiting(
            this IServiceCollection services,
            IConfiguration configuration)
        {
            services.Configure<RateLimitSettings>(configuration.GetSection(RateLimitSettings.SectionName));

            services.AddRateLimiter(options =>
            {
                options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
                options.OnRejected = WriteRejectionAsync;

                options.GlobalLimiter = PartitionedRateLimiter.CreateChained(
                    PartitionedRateLimiter.Create<HttpContext, string>(context =>
                        IsApi(context)
                            ? FixedWindow($"global:{ClientKey(context)}", Settings(context).Global)
                            : RateLimitPartition.GetNoLimiter("not-api")),
                    PartitionedRateLimiter.Create<HttpContext, string>(context =>
                        IsApi(context) && IsWrite(context)
                            ? FixedWindow($"writes:{ClientKey(context)}", Settings(context).Writes)
                            : RateLimitPartition.GetNoLimiter("not-a-write")));

                options.AddPolicy(RateLimitPolicies.Auth, context =>
                    FixedWindow($"auth:{IpKey(context)}", Settings(context).Auth));

                options.AddPolicy(RateLimitPolicies.Uploads, context =>
                    FixedWindow($"uploads:{ClientKey(context)}", Settings(context).Uploads));
            });

            return services;
        }

        private static RateLimitPartition<string> FixedWindow(string key, RateLimitRule rule) =>
            RateLimitPartition.GetFixedWindowLimiter(key, _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = rule.PermitLimit,
                Window = TimeSpan.FromSeconds(rule.WindowSeconds),
                QueueLimit = 0,
            });

        private static RateLimitSettings Settings(HttpContext context) =>
            context.RequestServices.GetRequiredService<IOptions<RateLimitSettings>>().Value;

        private static bool IsApi(HttpContext context) =>
            context.Request.Path.StartsWithSegments("/api");

        private static bool IsWrite(HttpContext context) =>
            !HttpMethods.IsGet(context.Request.Method)
            && !HttpMethods.IsHead(context.Request.Method)
            && !HttpMethods.IsOptions(context.Request.Method);

        private static string IpKey(HttpContext context) =>
            $"ip:{context.Connection.RemoteIpAddress}";

        private static string ClientKey(HttpContext context) =>
            context.User.FindFirstValue(ClaimTypes.NameIdentifier) is { } userId
                ? $"user:{userId}"
                : IpKey(context);

        private static async ValueTask WriteRejectionAsync(OnRejectedContext context, CancellationToken cancellationToken)
        {
            var seconds = context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter)
                ? (int)Math.Ceiling(retryAfter.TotalSeconds)
                : 60;

            context.HttpContext.Response.Headers.RetryAfter = seconds.ToString();
            await context.HttpContext.Response.WriteAsJsonAsync(new
            {
                code = "rate_limited",
                message = $"Too many requests. Try again in {seconds} seconds.",
                retryAfterSeconds = seconds
            }, cancellationToken);
        }
    }
}