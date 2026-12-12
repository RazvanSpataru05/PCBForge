using PCBForge.backend.Exceptions;
using PCBForge.backend.Models.DTOs;
using PCBForge.backend.Repositories;

namespace PCBForge.backend.Services
{
    public class AdminService : IAdminService
    {
        private const string AdminRole = "admin";

        private readonly IUserRepository _userRepository;
        private readonly ITemplateRepository _templateRepository;
        private readonly IPurchaseRepository _purchaseRepository;
        private readonly IImageService _imageService;

        public AdminService(
            IUserRepository userRepository,
            ITemplateRepository templateRepository,
            IPurchaseRepository purchaseRepository,
            IImageService imageService)
        {
            _userRepository = userRepository;
            _templateRepository = templateRepository;
            _purchaseRepository = purchaseRepository;
            _imageService = imageService;
        }

        public async Task<List<AdminTemplateDto>> GetTemplatesAsync(int adminId)
        {
            await EnsureAdminAsync(adminId);
            return await _templateRepository.GetAllForAdminAsync();
        }

        public async Task DeleteTemplateAsync(int id, int adminId)
        {
            await EnsureAdminAsync(adminId);

            var template = await _templateRepository.GetByIdAsync(id)
                ?? throw new TemplateDoesNotExistException("Template does not exist.");

            if (await _purchaseRepository.HasAnyForTemplateAsync(id))
            {
                throw new TemplateLockedException("This template has been purchased, so it can only be hidden.");
            }

            var previewPath = template.PreviewImagePath;
            await _templateRepository.DeleteAsync(template);
            _imageService.Delete(previewPath);
        }

        public async Task HideTemplateAsync(int id, int adminId)
        {
            await EnsureAdminAsync(adminId);

            var template = await _templateRepository.GetByIdAsync(id)
                ?? throw new TemplateDoesNotExistException("Template does not exist.");

            template.IsPublic = false;
            await _templateRepository.UpdateAsync(template);
        }

        private async Task EnsureAdminAsync(int userId)
        {
            var user = await _userRepository.GetByIdAsync(userId);
            if (user == null || user.Role.Name != AdminRole)
            {
                throw new NotAdminException("Only administrators can do this.");
            }
        }
    }
}
