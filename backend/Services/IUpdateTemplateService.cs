using PCBForge.backend.Models.DTOs;

namespace PCBForge.backend.Services
{
    public interface IUpdateTemplateService
    {
        public Task UpdateDetailsAsync(int id, EditTemplateDetailsDto dto, int userId);
        public Task<string> UpdatePreviewAsync(int id, IFormFile file, int userId);
        public Task SetVisibilityAsync(int id, bool isPublic, decimal? price, int userId);
        public Task DeleteAsync(int id, int userId);
    }
}
