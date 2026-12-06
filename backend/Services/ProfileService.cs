using PCBForge.backend.Models;
using PCBForge.backend.Models.DTOs;
using PCBForge.backend.Repositories;
using PCBForge.backend.Exceptions;

namespace PCBForge.backend.Services
{
    public class ProfileService : IProfileService
    {
        private readonly IUserRepository _userRepository;
        private readonly IImageService _imageService;

        public ProfileService(IUserRepository userRepository, IImageService imageService)
        {
            _userRepository = userRepository;
            _imageService = imageService;
        }

        public async Task<UserResponseDto> GetAsync(int userId)
        {
            var user = await GetUserAsync(userId);

            return new UserResponseDto
            {
                Id = user.Id,
                FirstName = user.FirstName,
                LastName = user.LastName,
                Email = user.Email,
                Role = user.Role.Name,
                AvatarPath = user.AvatarPath,
            };
        }

        public async Task<string> UpdateAvatarAsync(int userId, IFormFile file, AvatarCropDto crop)
        {
            var user = await GetUserAsync(userId);
            var oldPath = user.AvatarPath;

            var newPath = await _imageService.SaveAvatarAsync(file, crop);
            user.AvatarPath = newPath;
            await _userRepository.UpdateAsync(user);

            _imageService.Delete(oldPath);
            return newPath;
        }

        public async Task RemoveAvatarAsync(int userId)
        {
            var user = await GetUserAsync(userId);
            var oldPath = user.AvatarPath;
            if (oldPath == null) return;

            user.AvatarPath = null;
            await _userRepository.UpdateAsync(user);

            _imageService.Delete(oldPath);
        }

        private async Task<User> GetUserAsync(int userId)
        {
            return await _userRepository.GetByIdAsync(userId)
                ?? throw new UserDoesNotExistException("User does not exist");
        }
    }
}
