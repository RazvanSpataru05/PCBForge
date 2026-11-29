using PCBForge.backend.Models;

namespace PCBForge.backend.Services
{
    public interface ITemplateRepository
    {
        public Task AddAsync(Template template);
        public Task<bool> ExistsByOwnerAndNameAsync(int ownerId, string name);
    } 
}
