using PCBForge.backend.Models.DTOs;

namespace PCBForge.backend.Services
{
    public interface IImageService
    {
        public Task<string> SaveTemplatePreviewAsync(IFormFile file, CancellationToken ct = default);
        public Task<string> SaveAvatarAsync(IFormFile file, AvatarCropDto crop, CancellationToken ct = default);
        public void Delete(string? relativePath);
        public string? GetPhysicalPath(string folder, string fileName);
    }
}
