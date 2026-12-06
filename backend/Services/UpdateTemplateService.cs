using Microsoft.Extensions.Validation;
using PCBForge.backend.Exceptions;
using PCBForge.backend.Models.DTOs;
using PCBForge.backend.Repositories;

namespace PCBForge.backend.Services
{
    public class UpdateTemplateService : IUpdateTemplateService
    {
        private readonly ITemplateRepository _templateRepository;
        private readonly ITemplateVersionRepository _versionRepository;
        private readonly IBoardDataService _boardDataService;
        private readonly IPurchaseRepository _purchaseRepository;
        private readonly IImageService _imageService;

        public UpdateTemplateService(
            ITemplateRepository templateRepository,
            ITemplateVersionRepository versionRepository,
            IBoardDataService boardDataService,
            IPurchaseRepository purchaseRepository,
            IImageService imageService)
        {
            _templateRepository = templateRepository;
            _versionRepository = versionRepository;
            _boardDataService = boardDataService;
            _purchaseRepository = purchaseRepository;
            _imageService = imageService;
        }

        public async Task UpdateAsync(int id, UpdateTemplateDto dto, int userId)
        {
            var template = await _templateRepository.GetByIdAsync(id)
                ?? throw new TemplateDoesNotExistException("Template does not exist.");

            if (template.OwnerId != userId)
            {
                throw new TemplateOwnedByOtherUserException("Template is owned by another user.");
            }

            if (await _purchaseRepository.IsTemplateSoldAsync(id))
            {
                throw new TemplateLockedException("This template has been sold. Its version can no longer be changed.");
            }

            var latest = await _versionRepository.GetLatestAsync(id)
                ?? throw new InvalidOperationException("Template has no version.");

            latest.BoardData = await _boardDataService.ValidateAndSerializeAsync(dto);
            template.UpdatedAt = DateTime.UtcNow;

            await _versionRepository.UpdateAsync(latest);
        }

        public async Task UpdateDetailsAsync(int id, EditTemplateDetailsDto dto, int userId)
        {
            var name = dto.Name.Trim();
            if (name.Length == 0)
            {
                throw new InvalidTemplateException("Template name is required.");
            }

            if (await _templateRepository.ExistsByOwnerAndNameAsync(userId, name, id))
            {
                throw new InvalidTemplateException("You already have a template with this name.");
            }

            var description = string.IsNullOrWhiteSpace(dto.Description) ? null : dto.Description;

            await _templateRepository.UpdateDetailsAsync(id, dto with { Name = name, Description = description }, userId);
        }

        public async Task<string> UpdatePreviewAsync(int id, IFormFile file, int userId)
        {
            var template = await _templateRepository.GetByIdAsync(id)
                ?? throw new TemplateDoesNotExistException("Template does not exist.");

            if (template.OwnerId != userId)
            {
                throw new TemplateOwnedByOtherUserException("Template is owned by another user.");
            }

            var oldPath = template.PreviewImagePath;
            var newPath = await _imageService.SaveTemplatePreviewAsync(file);

            template.PreviewImagePath = newPath;
            await _templateRepository.UpdateAsync(template);

            _imageService.Delete(oldPath);
            return newPath;
        }
        
        public async Task SetVisibilityAsync(int id, bool isPublic, int userId)
        {
            var template = await _templateRepository.GetByIdAsync(id)
                ?? throw new TemplateDoesNotExistException("Template does not exist.");

            if (template.OwnerId != userId)
            {
                throw new TemplateOwnedByOtherUserException("Template is owned by another user.");
            }

            template.IsPublic = isPublic;
            await _templateRepository.UpdateAsync(template);
        }
    }
}
