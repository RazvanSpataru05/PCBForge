using PCBForge.backend.Models;
using PCBForge.backend.Models.DTOs;

namespace PCBForge.backend.Repositories
{
    public interface ITemplateRepository
    {
        public Task AddAsync(Template template);
        public Task<bool> ExistsByOwnerAndNameAsync(int ownerId, string name);
        public Task<Template?> GetByIdAsync(int id);
        public Task UpdateAsync(Template template);
        public Task<List<TemplateListItemDto>> GetByOwnerIdAsync(int ownerId);
    } 
}
