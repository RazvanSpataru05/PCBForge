using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using PCBForge.backend.Exceptions;
using PCBForge.backend.Models.DTOs;
using PCBForge.backend.Services;
using System.Security.Claims;
using PCBForge.backend.Utils;

namespace PCBForge.backend.Controllers
{
    [Authorize]
    [ApiController]
    [Route("api/[controller]")]
    public class UsersController : ControllerBase
    {
        private readonly IProfileService _profileService;

        public UsersController(IProfileService profileService)
        {
            _profileService = profileService;
        }

        [HttpPut("me/avatar")]
        [EnableRateLimiting(RateLimitPolicies.Uploads)]
        [RequestSizeLimit(ImageService.MaxRequestSize)]
        [RequestFormLimits(MultipartBodyLengthLimit = ImageService.MaxRequestSize)]
        public async Task<IActionResult> UploadAvatar(IFormFile file, [FromForm] AvatarCropDto crop)
        {
            if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out int userId))
            {
                return Unauthorized("User ID claims is missing or is invalid.");
            }

            try
            {
                var avatarPath = await _profileService.UpdateAvatarAsync(userId, file, crop);

                return Ok(new { avatarPath });
            }
            catch (InvalidImageException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (UserDoesNotExistException ex)
            {
                return Unauthorized(new { message = ex.Message });
            }
        }

        [HttpDelete("me/avatar")]
        public async Task<IActionResult> RemoveAvatar()
        {
            if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out int userId))
            {
                return Unauthorized("User ID claim is missing or is invalid.");
            }

            try
            {
                await _profileService.RemoveAvatarAsync(userId);
                return NoContent();
            }
            catch (UserDoesNotExistException ex)
            {
                return Unauthorized(new { message = ex.Message });
            }
        }
    }
}
