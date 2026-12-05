using Microsoft.EntityFrameworkCore;
using PCBForge.backend.Data;
using PCBForge.backend.Models;
using PCBForge.backend.Models.DTOs;

namespace PCBForge.backend.Repositories
{
    public class TemplateVersionRepository : ITemplateVersionRepository
    {
        private readonly AppDbContext _context;

        public TemplateVersionRepository(AppDbContext context)
        {
            _context = context;
        }

        public async Task<TemplateVersion?> GetLatestAsync(int templateId)
        {
            return await _context.TemplateVersions
                .Where(v => v.TemplateId == templateId)
                .OrderByDescending(v => v.VersionNumber)
                .FirstOrDefaultAsync();
        }

        public async Task UpdateAsync(TemplateVersion version)
        {
            _context.TemplateVersions.Update(version);
            await _context.SaveChangesAsync();
        }  
        public async Task<List<TemplateVersionListItemDto>> GetByTemplateIdAsync(int templateId)
        {
            return await _context.TemplateVersions
                .AsNoTracking()
                .Where(v => v.TemplateId == templateId)
                .OrderBy(v => v.VersionNumber)
                .Select(v => new TemplateVersionListItemDto
                {
                    Id = v.Id,
                    VersionNumber = v.VersionNumber,
                    Name = v.Name,
                    CreatedAt = v.CreatedAt,
                })
                .ToListAsync();
        }

        public async Task<TemplateVersion?> GetByIdAsync(int templateId, int versionId)
        {
            return await _context.TemplateVersions
                .FirstOrDefaultAsync(v => v.Id == versionId && v.TemplateId == templateId);
        }

        public async Task<int> GetMaxVersionNumberAsync(int templateId)
        {
            return await _context.TemplateVersions
                .Where(v => v.TemplateId == templateId)
                .MaxAsync(v => (int?)v.VersionNumber) ?? 0;
        }

        public async Task<bool> ExistsByNameAsync(int templateId, string name)
        {
            var lowered = name.ToLower();
            return await _context.TemplateVersions
                .AnyAsync(v => v.TemplateId == templateId && v.Name.ToLower() == lowered);
        }

        public async Task<int> CountAsync(int templateId)
        {
            return await _context.TemplateVersions
                .CountAsync(v => v.TemplateId == templateId);
        }

        public async Task AddAsync(TemplateVersion version)
        {
            _context.TemplateVersions.Add(version);
            await _context.SaveChangesAsync();
        }

        public async Task DeleteAsync(TemplateVersion version)
        {
            _context.TemplateVersions.Remove(version);
            await _context.SaveChangesAsync();
        }
    }
}
