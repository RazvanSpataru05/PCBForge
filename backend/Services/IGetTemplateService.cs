using PCBForge.backend.Models.DTOs;

namespace PCBForge.backend.Services
{
    public interface IGetTemplateService
    {
        public Task<TemplateDetailsDto> GetByIdAsync(int id, int userId);
        public Task<List<TemplateListItemDto>> GetAllByOwnerAsync(int ownerId);
        public Task<List<PublicTemplateDto>> GetLatestPublicAsync(int count, int? userId);
    }
}
