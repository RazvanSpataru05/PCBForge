using PCBForge.backend.Exceptions;
using PCBForge.backend.Models;
using PCBForge.backend.Models.DTOs;
using PCBForge.backend.Repositories;

namespace PCBForge.backend.Services
{
    public class TemplateVersionService : ITemplateVersionService
    {
        private readonly ITemplateRepository _templateRepository;
        private readonly ITemplateVersionRepository _versionRepository;
        private readonly IPurchaseRepository _purchaseRepository;
        private readonly IBoardDataService _boardDataService;

        public TemplateVersionService(
            ITemplateRepository templateRepository,
            ITemplateVersionRepository versionRepository,
            IPurchaseRepository purchaseRepository,
            IBoardDataService boardDataService)
        {
            _templateRepository = templateRepository;
            _versionRepository = versionRepository;
            _purchaseRepository = purchaseRepository;
            _boardDataService = boardDataService;
        }

        public async Task<TemplateVersionsDto> GetAllAsync(int templateId, int userId)
        {
            var template = await GetReadableTemplateAsync(templateId, userId);

            return new TemplateVersionsDto
            {
                CanEdit = await CanEditAsync(template, userId),
                Versions = await _versionRepository.GetByTemplateIdAsync(templateId),
                IsOwner = template.OwnerId == userId
            };
        }

        public async Task<TemplateVersionDetailsDto> GetByIdAsync(int templateId, int versionId, int userId)
        {
            var template = await GetReadableTemplateAsync(templateId, userId);

            var version = await _versionRepository.GetByIdAsync(templateId, versionId)
                ?? throw new VersionDoesNotExistException("Version does not exist.");

            var data = _boardDataService.Deserialize(version.BoardData);

            return new TemplateVersionDetailsDto
            {
                Id = version.Id,
                VersionNumber = version.VersionNumber,
                Name = version.Name,
                CreatedAt = version.CreatedAt,
                CanEdit = await CanEditAsync(template, userId),
                Board = data.Board,
                PlacedComponents = data.PlacedComponents,
                Traces = data.Traces,
                Vias = data.Vias,
                Texts = data.Texts,
            };
        }

        public async Task<int> CreateAsync(int templateId, CreateTemplateVersionDto dto, int userId)
        {
            var template = await GetOwnedTemplateAsync(templateId, userId);

            var nextNumber = await _versionRepository.GetMaxVersionNumberAsync(templateId) + 1;
            var name = string.IsNullOrWhiteSpace(dto.Name) ? $"VERSION_{nextNumber}" : dto.Name.Trim();

            if (await _versionRepository.ExistsByNameAsync(templateId, name))
            {
                throw new InvalidTemplateException($"A version named {name} already exists.");
            }

            var version = new TemplateVersion
            {
                TemplateId = templateId,
                VersionNumber = nextNumber,
                Name = name,
                BoardData = await _boardDataService.ValidateAndSerializeAsync(dto),
                CreatedAt = DateTime.UtcNow
            };

            template.UpdatedAt = DateTime.UtcNow;
            await _versionRepository.AddAsync(version);

            return version.Id;
        }

        public async Task UpdateAsync(int templateId, int versionId, UpdateTemplateDto dto, int userId)
        {
            var template = await GetOwnedTemplateAsync(templateId, userId);
            await EnsureNotSoldAsync(templateId);

            var version = await _versionRepository.GetByIdAsync(templateId, versionId)
                ?? throw new VersionDoesNotExistException("Version does not exist.");

            version.BoardData = await _boardDataService.ValidateAndSerializeAsync(dto);
            template.UpdatedAt = DateTime.UtcNow;

            await _versionRepository.UpdateAsync(version);
        }

        public async Task DeleteAsync(int templateId, int versionId, int userId)
        {
            await GetOwnedTemplateAsync(templateId, userId);
            await EnsureNotSoldAsync(templateId);

            var version = await _versionRepository.GetByIdAsync(templateId, versionId)
                ?? throw new VersionDoesNotExistException("Version does not exist.");

            if (await _versionRepository.CountAsync(templateId) <= 1)
            {
                throw new InvalidTemplateException("A template must keep at least one version.");
            }

            await _versionRepository.DeleteAsync(version);
        }

        private async Task<Template> GetOwnedTemplateAsync(int templateId, int userId)
        {
            var template = await _templateRepository.GetByIdAsync(templateId)
                ?? throw new TemplateDoesNotExistException("Template does not exist.");

            if (template.OwnerId != userId)
            {
                throw new TemplateOwnedByOtherUserException("Template is owned by another user.");
            }

            return template;
        }

        private async Task<Template> GetReadableTemplateAsync(int templateId, int userId)
        {
            var template = await _templateRepository.GetByIdAsync(templateId)
                ?? throw new TemplateDoesNotExistException("Template does not exist.");

            if (template.OwnerId == userId)
            {
                return template;
            }

            if (template.IsPublic && await _templateRepository.GetCurrentPriceAsync(templateId) == 0)
            {
                return template; 
            }

            if (!await _purchaseRepository.HasUserPurchasedAsync(userId, templateId))
            {
                throw new TemplateOwnedByOtherUserException("You have not purchased this template.");
            }

            return template;
        }

        private async Task EnsureNotSoldAsync(int templateId)
        {
            if (await _purchaseRepository.IsTemplateSoldAsync(templateId))
            {
                throw new TemplateLockedException("This template has been sold. Its versions can no longer be changed or deleted.");
            }
        }

        private async Task<bool> CanEditAsync(Template template, int userId)
        {
            return template.OwnerId == userId && !await _purchaseRepository.IsTemplateSoldAsync(template.Id);
        }
    }
}