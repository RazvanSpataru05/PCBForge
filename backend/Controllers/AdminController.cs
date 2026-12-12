using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PCBForge.backend.Exceptions;
using PCBForge.backend.Services;
using System.Security.Claims;

namespace PCBForge.backend.Controllers
{
    [Authorize(Roles = "admin")]
    [ApiController]
    [Route("api/admin")]
    public class AdminController : ControllerBase
    {
        private readonly IAdminService _adminService;

        public AdminController(IAdminService adminService)
        {
            _adminService = adminService;
        }

        [HttpGet("templates")]
        public async Task<IActionResult> GetTemplates()
        {
            if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out int adminId))
            {
                return Unauthorized("User ID claims is missing or is invalid.");
            }

            try
            {
                return Ok(await _adminService.GetTemplatesAsync(adminId));
            }
            catch (NotAdminException ex)
            {
                return StatusCode(StatusCodes.Status403Forbidden, ex.Message);
            }
        }

        [HttpDelete("templates/{id}")]
        public async Task<IActionResult> DeleteTemplate(int id)
        {
            if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out int adminId))
            {
                return Unauthorized("User ID claims is missing or is invalid.");
            }

            try
            {
                await _adminService.DeleteTemplateAsync(id, adminId);
                return NoContent();
            }
            catch (NotAdminException ex)
            {
                return StatusCode(StatusCodes.Status403Forbidden, ex.Message);
            }
            catch (TemplateDoesNotExistException ex)
            {
                return NotFound(ex.Message);
            }
            catch (TemplateLockedException ex)
            {
                return Conflict(ex.Message);
            }
        }

        [HttpPut("templates/{id}/hide")]
        public async Task<IActionResult> HideTemplate(int id)
        {
            if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out int adminId))
            {
                return Unauthorized("User ID claims is missing or is invalid.");
            }

            try
            {
                await _adminService.HideTemplateAsync(id, adminId);
                return NoContent();
            }
            catch (NotAdminException ex)
            {
                return StatusCode(StatusCodes.Status403Forbidden, ex.Message);
            }
            catch (TemplateDoesNotExistException ex)
            {
                return NotFound(ex.Message);
            }
        }

        [HttpPut("templates/{id}/unhide")]
        public async Task<IActionResult> UnhideTemplate(int id)
        {
            if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out int adminId))
            {
                return Unauthorized("User ID claim is missing or is invalid.");
            }

            try
            {
                await _adminService.UnhideTemplateAsync(id, adminId);
                return NoContent();
            }
            catch (TemplateDoesNotExistException ex)
            {
                return NotFound(ex.Message);
            }
            catch (InvalidTemplateException ex)
            {
                return Conflict(ex.Message);
            }
            catch (NotAdminException ex)
            {
                return StatusCode(StatusCodes.Status403Forbidden, ex.Message);
            }
        }
    }
}
