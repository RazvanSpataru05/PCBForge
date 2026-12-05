using PCBForge.backend.Exceptions;
using PCBForge.backend.Models;
using PCBForge.backend.Models.DTOs;
using PCBForge.backend.Repositories;

namespace PCBForge.backend.Services
{
    public class CreateTemplateService : ICreateTemplateService
    {
        private readonly ITemplateRepository _templateRepository;
        private readonly IBoardDataService _boardDataService;

        public CreateTemplateService(
            ITemplateRepository templateRepository,
            IBoardDataService boardDataService)
        {
            _templateRepository = templateRepository;
            _boardDataService = boardDataService;
        }

        public async Task<int> CreateAsync(CreateTemplateDto dto, int userId, CancellationToken ct = default)
        {
            var name = dto.Name.Trim();
            if (name.Length == 0)
            {
                throw new InvalidTemplateException("Template name is required.");
            }

            if (await _templateRepository.ExistsByOwnerAndNameAsync(userId, name))
            {
                throw new InvalidTemplateException($"Template with name {name} already exists.");
            }

            var boardData = await _boardDataService.ValidateAndSerializeAsync(dto.Board, dto.PlacedComponents, ct);
            var now = DateTime.UtcNow;

            var template = new Template
            {
                Name = name,
                Description = string.IsNullOrWhiteSpace(dto.Description) ? null : dto.Description,
                PreviewImagePath = "",
                OwnerId = userId,
                CreatedAt = now,
                UpdatedAt = now,
                Versions =
                [
                    new TemplateVersion
                    {
                        VersionNumber = 1,
                        Name = "VERSION_1",
                        BoardData = boardData,
                        CreatedAt = now
                    }
                ]
            };

            await _templateRepository.AddAsync(template);
            return template.Id;
        }
    }
}
