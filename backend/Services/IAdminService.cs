using PCBForge.backend.Models.DTOs;

namespace PCBForge.backend.Services
{
    public interface IAdminService
    {
        public Task<List<AdminTemplateDto>> GetTemplatesAsync(int adminId);
        public Task DeleteTemplateAsync(int id, int adminId);
        public Task HideTemplateAsync(int id, int adminId);
        public Task UnhideTemplateAsync(int id, int adminId);
    }
}
