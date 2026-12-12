using Microsoft.EntityFrameworkCore;
using PCBForge.backend.Data;
using PCBForge.backend.Models;
using PCBForge.backend.Models.DTOs;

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

        public async Task<bool> ExistsByReferenceAsync(string paymentReference)
        {
            return await _context.Purchases.AnyAsync(p => p.PaymentReference == paymentReference);
        }

        public async Task AddAsync(Purchase purchase)
        {
            _context.Purchases.Add(purchase);
            await _context.SaveChangesAsync();
        }

        public async Task<List<PurchasedTemplateDto>> GetSucceededByUserAsync(int userId)
        {
            return await _context.Purchases
                .AsNoTracking()
                .Where(p => p.UserId == userId && p.Status == SuceededStatus)
                .OrderByDescending(p => p.PurchasedAt)
                .Select(p => new PurchasedTemplateDto
                {
                    Id = p.TemplateId,
                    Name = p.Template.Name,
                    Description = p.Template.Description,
                    PreviewImagePath = p.Template.PreviewImagePath,
                    AuthorName = p.Template.Owner.FirstName + " " +
                                 p.Template.Owner.LastName.Substring(0, 1) + ".",
                    VersionCount = p.Template.Versions.Count,
                    PricePaid = p.PricePaid,
                    PurchasedAt = p.PurchasedAt,
                })
                .ToListAsync();
        }
    }
}
