using PCBForge.backend.Models.DTOs;

namespace PCBForge.backend.Services
{
    public interface ITemplateVersionService
    {
        public Task<TemplateVersionsDto> GetAllAsync(int templateId, int userId);
        public Task<TemplateVersionDetailsDto> GetByIdAsync(int templateId, int versionId, int userId);
        public Task<int> CreateAsync(int templateId, CreateTemplateVersionDto dto, int userId);
        public Task UpdateAsync(int templateId, int versionId, UpdateTemplateDto dto, int userId);
        public Task DeleteAsync(int templateId, int versionId, int userId);
    }
}
