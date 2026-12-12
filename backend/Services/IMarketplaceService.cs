using PCBForge.backend.Models.DTOs;

namespace PCBForge.backend.Services
{
    public interface IMarketplaceService
    {
        public Task<MarketplaceTemplateDto> GetTemplateAsync(int templateId, int userId);
        public Task<string> StartCheckoutAsync(int templateId, int userId, CancellationToken ct = default);
        public Task<CheckoutStatusDto> GetCheckoutStatusAsync(string sessionId, int userId, CancellationToken ct = default);
        public Task HandleWebhookAsync(string payload, string? signatureHeader);
        public Task<List<PurchasedTemplateDto>> GetPurchasesAsync(int userId);
    }
}
