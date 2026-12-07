using PCBForge.backend.Exceptions;
using PCBForge.backend.Models.DTOs;
using PCBForge.backend.Repositories;

namespace PCBForge.backend.Services
{
    public class GetTemplateService : IGetTemplateService
    {
        public const int MaxLatestCount = 24;
        private readonly ITemplateRepository _templateRepository;
        private readonly ITemplateVersionRepository _versionRepository;
        private readonly IBoardDataService _boardDataService;

        public GetTemplateService(ITemplateRepository templateRepository,
            ITemplateVersionRepository versionRepository,
            IBoardDataService boardDataService)
        {
            _templateRepository = templateRepository;
            _versionRepository = versionRepository;
            _boardDataService = boardDataService;
        }

        public async Task<TemplateDetailsDto> GetByIdAsync(int id, int userId)
        {
            var template = await _templateRepository.GetByIdAsync(id)
                ?? throw new TemplateDoesNotExistException("Template does not exist.");

            if (template.OwnerId != userId)
            {
                throw new TemplateOwnedByOtherUserException("Template is owned by another user.");
            }

            var latest = await _versionRepository.GetLatestAsync(id)
                ?? throw new InvalidOperationException("Template has no version");
            var data = _boardDataService.Deserialize(latest.BoardData);

            return new TemplateDetailsDto
            {
                Id = template.Id,
                Name = template.Name,
                Description = template.Description,
                Board = data.Board,
                PlacedComponents = data.PlacedComponents,
                Traces = data.Traces,
                Vias = data.Vias,
                Texts = data.Texts,
            };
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
