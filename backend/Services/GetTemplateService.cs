using PCBForge.backend.Models.DTOs;
using PCBForge.backend.Repositories;

namespace PCBForge.backend.Services
{
    public class GetTemplateService : IGetTemplateService
    {
        public const int MaxLatestCount = 24;
        private readonly ITemplateRepository _templateRepository;
        public GetTemplateService(ITemplateRepository templateRepository)
        {
            _templateRepository = templateRepository;
        }
        public async Task<List<TemplateListItemDto>> GetAllByOwnerAsync(int ownerId)
        {
            return await _templateRepository.GetByOwnerIdAsync(ownerId);
        }

        public async Task<List<PublicTemplateDto>> GetLatestPublicAsync(int count, int? userId)
        {
            return await _templateRepository.GetLatestPublicAsync(Math.Clamp(count, 1, MaxLatestCount), userId);
        }
    }
}
