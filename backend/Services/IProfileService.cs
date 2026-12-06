using PCBForge.backend.Models.DTOs;

namespace PCBForge.backend.Services
{
    public interface IProfileService
    {
        public Task<UserResponseDto> GetAsync(int userId);
        public Task<string> UpdateAvatarAsync(int userId, IFormFile file, AvatarCropDto crop);
        public Task RemoveAvatarAsync(int userId);
    }
}
