using Microsoft.EntityFrameworkCore;
using PCBForge.backend.Data;

namespace PCBForge.backend.Repositories
{
    public class PurchaseRepository : IPurchaseRepository
    {
        private const string SuceededStatus = "succeeded";
        private readonly AppDbContext _context;

        public PurchaseRepository(AppDbContext context)
        {
            _context = context;
        }

        public async Task<bool> IsTemplateSoldAsync(int templateId)
        {
            return await _context.Purchases
                .AnyAsync(p => p.TemplateId == templateId && p.Status == SuceededStatus);
        }

        public async Task<bool> HasUserPurchasedAsync(int userId, int templateId)
        {
            return await _context.Purchases
                .AnyAsync(p => p.UserId == userId && p.TemplateId == templateId
                && p.Status == SuceededStatus);
        }

        public async Task<bool> HasAnyForTemplateAsync(int templateId)
        {
            return await _context.Purchases.AnyAsync(p => p.TemplateId == templateId);
        }
    }
}
