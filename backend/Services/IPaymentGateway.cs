namespace PCBForge.backend.Services
{
    public record CheckoutRequest(
        int TemplateId,
        int UserId,
        string TemplateName,
        long AmountCents
        );

    public record CheckoutSession(
        string Id,
        string? ClientSecret,
        string Status,
        bool IsPaid,
        long AmountCents,
        int TemplateId,
        int UserId
        );

    public interface IPaymentGateway
    {
        public Task<CheckoutSession> CreateCheckoutSessionAsync(CheckoutRequest request, CancellationToken ct = default);
        public Task<CheckoutSession?> GetCheckoutSessionAsync(string sessionId, CancellationToken ct = default);
        public CheckoutSession? ReadPaidCheckoutEvent(string payload, string? signatureHeader);
    }
}
