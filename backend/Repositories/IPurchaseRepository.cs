using PCBForge.backend.Models;
using PCBForge.backend.Models.DTOs;

namespace PCBForge.backend.Repositories
{
    public interface IPurchaseRepository
    {
        public Task<bool> IsTemplateSoldAsync(int templateId);
        public Task<bool> HasUserPurchasedAsync(int userId, int templateId);
        public Task<bool> HasAnyForTemplateAsync(int templateId);
        public Task<bool> ExistsByReferenceAsync(string paymentReference);
        public Task AddAsync(Purchase purchase);
        public Task<List<PurchasedTemplateDto>> GetSucceededByUserAsync(int userId);
    }
}
