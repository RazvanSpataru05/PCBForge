using PCBForge.backend.Exceptions;
using PCBForge.backend.Models.DTOs;
using PCBForge.backend.Repositories;

namespace PCBForge.backend.Services
{
    public class UpdateTemplateService : IUpdateTemplateService
    {
        private readonly ITemplateRepository _templateRepository;
        private readonly IPurchaseRepository _purchaseRepository;
        private readonly IImageService _imageService;

        public UpdateTemplateService(
            ITemplateRepository templateRepository,
            IPurchaseRepository purchaseRepository,
            IImageService imageService)
        {
            _templateRepository = templateRepository;
            _purchaseRepository = purchaseRepository;
            _imageService = imageService;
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

        public async Task DeleteAsync(int id, int userId)
        {
            var template = await _templateRepository.GetByIdAsync(id)
                ?? throw new TemplateDoesNotExistException("Template does not exist.");

            if (template.OwnerId != userId)
            {
                throw new TemplateOwnedByOtherUserException("Template is owned by another user.");
            }

            if (await _purchaseRepository.HasAnyForTemplateAsync(id))
            {
                throw new TemplateLockedException("This template has purchase, so it can no longer be deleted.");
            }

            var previewPath = template.PreviewImagePath;
            await _templateRepository.DeleteAsync(template);
            _imageService.Delete(previewPath);
        }
    }
}
