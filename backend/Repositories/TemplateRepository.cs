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
    }
}
