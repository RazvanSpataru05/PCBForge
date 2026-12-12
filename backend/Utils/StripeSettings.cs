namespace PCBForge.backend.Utils
{
    public class StripeSettings
    {
        public const string SectionName = "Stripe";

        public string SecretKey { get; set; } = string.Empty;
        public string WebhookSecret { get; set; } = string.Empty;
        public string SiteUrl { get; set; } = string.Empty;
        public string ApiBaseUrl { get; set; } = "https://api.stripe.com";
        public string ApiVersion { get; set; } = "2026-11-18.endive";
    }
}
