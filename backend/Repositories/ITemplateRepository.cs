using PCBForge.backend.Models;
using PCBForge.backend.Models.DTOs;

namespace PCBForge.backend.Repositories
{
    public interface ITemplateRepository
    {
        public Task AddAsync(Template template);
        public Task<Template?> GetByIdAsync(int id);
        public Task UpdateAsync(Template template);
        public Task<List<TemplateListItemDto>> GetByOwnerIdAsync(int userId);
        public Task UpdateDetailsAsync(int id, EditTemplateDetailsDto dto, int userId);
        public Task<bool> ExistsByOwnerAndNameAsync(int ownerId, string name, int? excludeId = null);
        public Task<List<PublicTemplateDto>> GetLatestPublicAsync(int count, int? userId);
        public Task DeleteAsync(Template template);
        public Task<List<AdminTemplateDto>> GetAllForAdminAsync();
        public Task<decimal?> GetCurrentPriceAsync(int templateId);
        public Task AddPriceAsync(int templateId, decimal price);
        public Task<MarketplaceTemplateDto?> GetMarketplaceDetailsAsync(int templateId, int userId);
    } 
}
