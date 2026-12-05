using PCBForge.backend.Models;
using PCBForge.backend.Models.DTOs;

namespace PCBForge.backend.Repositories
{
    public interface ITemplateVersionRepository
    {
        public Task<TemplateVersion?> GetLatestAsync(int templateId);
        public Task UpdateAsync(TemplateVersion version);
        public Task<List<TemplateVersionListItemDto>> GetByTemplateIdAsync(int templateId);
        public Task<TemplateVersion?> GetByIdAsync(int templateId, int versionId);
        public Task<int> GetMaxVersionNumberAsync(int templateId);
        public Task<bool> ExistsByNameAsync(int templateId, string name);
        public Task<int> CountAsync(int templateId);
        public Task AddAsync(TemplateVersion version);
        public Task DeleteAsync(TemplateVersion version);
    }
}
