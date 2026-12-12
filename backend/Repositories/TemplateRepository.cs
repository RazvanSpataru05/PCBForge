using Microsoft.EntityFrameworkCore;
using PCBForge.backend.Data;
using PCBForge.backend.Exceptions;
using PCBForge.backend.Models;
using PCBForge.backend.Models.DTOs;

namespace PCBForge.backend.Repositories
{
    public class TemplateRepository : ITemplateRepository
    {
        private readonly AppDbContext _context;

        public TemplateRepository(AppDbContext context)
        {
            _context = context;
        }

        public async Task AddAsync(Template template)
        {
            _context.Templates.Add(template);
            await _context.SaveChangesAsync();
        }
        public async Task<Template?> GetByIdAsync(int id)
        {
            return await _context.Templates
                .FirstOrDefaultAsync(t => t.Id == id);
        }
        public async Task UpdateAsync(Template template)
        {
            _context.Templates.Update(template);
            await _context.SaveChangesAsync();
        }
        public async Task<List<TemplateListItemDto>> GetByOwnerIdAsync(int ownerId)
        {
            return await _context.Templates
                .AsNoTracking()
                .Where(t => t.OwnerId == ownerId)
                .OrderByDescending(t => t.CreatedAt)
                .Select(t => new TemplateListItemDto
                {
                    Id = t.Id,
                    Name = t.Name,
                    Description = t.Description,
                    PreviewImagePath = t.PreviewImagePath,
                    CreatedAt = t.CreatedAt,
                    UpdatedAt = t.UpdatedAt,
                    IsPublic = t.IsPublic,
                    VersionCount = t.Versions.Count,
                    Price = t.TemplatePrices
                            .OrderByDescending(p => p.ValidFrom)
                            .ThenByDescending(p => p.Id)
                            .Select(p => (decimal?)p.Price)
                            .FirstOrDefault()
                })
                .ToListAsync();
        }
        public async Task UpdateDetailsAsync(int id, EditTemplateDetailsDto dto, int userId)
        {

            var template = await _context.Templates
            .FirstOrDefaultAsync(t => t.Id == id && t.OwnerId == userId);

            if (template == null)
            {
                throw new TemplateDoesNotExistException("Template does not exist.");
            }

            template.Name = dto.Name;
            template.Description = dto.Description;
            template.UpdatedAt = DateTime.UtcNow;

            await _context.SaveChangesAsync();
        }

        // Checks if the owner already has a template with this name (case-insensitive).
        // excludeId skips the template being renamed, so it doesn't conflict with itself.
        public async Task<bool> ExistsByOwnerAndNameAsync(int ownerId, string name, int? excludeId = null)
        {
            var lowered = name.ToLower();
            return await _context.Templates
                .AnyAsync(t => t.OwnerId == ownerId
                            && t.Name.ToLower() == lowered
                            && (excludeId == null || t.Id != excludeId));
        }

        public async Task<List<PublicTemplateDto>> GetLatestPublicAsync(int count, int? userId)
        {
            var rows = await _context.Templates
                 .AsNoTracking()
                 .Where(t => t.IsPublic)
                 .OrderByDescending(t => t.CreatedAt)
                 .Take(count)
                 .Select(t => new
                 {
                     Template = new PublicTemplateDto
                     {
                         Id = t.Id,
                         Name = t.Name,
                         Description = t.Description,
                         PreviewImagePath = t.PreviewImagePath,
                         AuthorName = t.Owner.FirstName + " " + t.Owner.LastName.Substring(0, 1) + ".",
                         CreatedAt = t.CreatedAt,
                         IsOwner = userId != null && t.OwnerId == userId,
                         VersionCount = t.Versions.Count,
                         Price = t.TemplatePrices
                         .OrderByDescending(p => p.ValidFrom)
                         .ThenByDescending(p => p.Id)
                         .Select(p => (decimal?)p.Price)
                         .FirstOrDefault()
                     },
                     IsPurchased = userId != null
                            && _context.Purchases.Any(p => p.TemplateId == t.Id && p.UserId == userId && p.Status == "succeeded")
                 })
                 .ToListAsync();

            return rows
                .Select(r => r.Template with
                {
                    CanOpen = userId != null && (r.Template.IsOwner || r.IsPurchased || r.Template.Price == 0)
                })
                .ToList();
        }

        public async Task DeleteAsync(Template template)
        {
            await using var transaction = await _context.Database.BeginTransactionAsync();

            await _context.TemplateVersions.Where(v => v.TemplateId == template.Id).ExecuteDeleteAsync();
            await _context.TemplatePrices.Where(p => p.TemplateId == template.Id).ExecuteDeleteAsync();
            _context.Templates.Remove(template);
            await _context.SaveChangesAsync();

            await transaction.CommitAsync();
        }

        public async Task<decimal?> GetCurrentPriceAsync(int templateId)
        {
            return await _context.TemplatePrices
                .AsNoTracking()
                .Where(p => p.TemplateId == templateId)
                .OrderByDescending(p => p.ValidFrom)
                .ThenByDescending(p => p.Id)
                .Select(p => (decimal?)p.Price)
                .FirstOrDefaultAsync();
        }

        public async Task AddPriceAsync(int templateId, decimal price)
        {
            _context.TemplatePrices.Add(new TemplatePrice
            {
                TemplateId = templateId,
                Price = price,
                ValidFrom = DateTime.UtcNow
            });
            await _context.SaveChangesAsync();
        }

        public async Task<MarketplaceTemplateDto?> GetMarketplaceDetailsAsync(int templateId, int userId)
        {
            var row = await _context.Templates
                .AsNoTracking()
                .Where(t => t.Id == templateId && (t.IsPublic || t.OwnerId == userId))
                .Select(t => new
                {
                    Template = new MarketplaceTemplateDto
                    {
                        Id = t.Id,
                        Name = t.Name,
                        Description = t.Description,
                        PreviewImagePath = t.PreviewImagePath,
                        AuthorName = t.Owner.FirstName + " " + t.Owner.LastName.Substring(0, 1) + ".",
                        CreatedAt = t.CreatedAt,
                        VersionCount = t.Versions.Count,
                        IsOwner = t.OwnerId == userId,
                        IsPurchased = _context.Purchases.Any(p => p.TemplateId == t.Id && p.UserId == userId && p.Status == "succeeded"),
                        Price = t.TemplatePrices
                        .OrderByDescending(p => p.ValidFrom)
                        .ThenByDescending(p => p.Id)
                        .Select(p => (decimal?)p.Price)
                        .FirstOrDefault()
                    },
                    t.IsPublic
                })
                .FirstOrDefaultAsync();

            if (row is null)
            {
                return null;
            }

            var template = row.Template;
            return template with
            {
                CanOpen = template.IsOwner || template.IsPurchased || (row.IsPublic && template.Price == 0)
            };
        }

        public async Task<List<AdminTemplateDto>> GetAllForAdminAsync()
        {
            return await _context.Templates
                .AsNoTracking()
                .OrderByDescending(t => t.CreatedAt)
                .Select(t => new AdminTemplateDto
                {
                    Id = t.Id,
                    Name = t.Name,
                    PreviewImagePath = t.PreviewImagePath,
                    OwnerName = t.Owner.FirstName + " " + t.Owner.LastName,
                    OwnerEmail = t.Owner.Email,
                    IsPublic = t.IsPublic,
                    IsSold = _context.Purchases.Any(p => p.TemplateId == t.Id),
                    VersionCount = t.Versions.Count,
                    CreatedAt = t.CreatedAt,
                    UpdatedAt = t.UpdatedAt,
                    HiddenByAdmin = t.HiddenByAdmin
                })
                .ToListAsync();
        }
    }
}
