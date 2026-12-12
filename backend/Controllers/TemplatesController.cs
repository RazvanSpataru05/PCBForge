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
    public class TemplatesController : ControllerBase
    {
        private readonly ICreateTemplateService _createTemplateService;
        private readonly IUpdateTemplateService _updateTemplateService;
        private readonly IGetTemplateService _getTemplateService;
        private readonly ILogger<TemplatesController> _logger;

        public TemplatesController(
            ICreateTemplateService createTemplateService,
            IUpdateTemplateService updateTemplateService,
            IGetTemplateService getTemplateService,
            ILogger<TemplatesController> logger)
        {
            _createTemplateService = createTemplateService;
            _updateTemplateService = updateTemplateService;
            _getTemplateService = getTemplateService;
            _logger = logger;
        }

        [HttpPost("create")]
        public async Task<IActionResult> Create(CreateTemplateDto dto)
        {
            if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out int userId))
            {
                return Unauthorized("User ID claim is missing or is invalid.");
            }

            try
            {
                int templateId = await _createTemplateService.CreateAsync(dto, userId);
                _logger.LogInformation("User {UserId} created template {TemplateId}", userId, templateId);
                return StatusCode(StatusCodes.Status201Created, templateId);
            }
            catch (InvalidTemplateException ex)
            {
                return StatusCode(StatusCodes.Status400BadRequest, ex.Message);
            }
        }

        // get all templates 
        [HttpGet]
        public async Task<IActionResult> Get()
        {
            if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out int userId))
            {
                return Unauthorized("User ID claim is missing or is invalid.");
            }

            var list = await _getTemplateService.GetAllByOwnerAsync(userId);
            return Ok(list);
        }

        [AllowAnonymous]
        [HttpGet("latest")]
        public async Task<IActionResult> GetLatest([FromQuery] int count = 12)
        {
            int? userId = int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : null;
            var list = await _getTemplateService.GetLatestPublicAsync(count, userId);

            return Ok(list);
        }

        [HttpPut("{id}/visibility")]
        public async Task<IActionResult> SetVisibility(int id, TemplateVisibilityDto dto)
        {
            if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out int userId))
            {
                return Unauthorized("User ID claim is missing or is invalid.");
            }

            try
            {
                await _updateTemplateService.SetVisibilityAsync(id, dto.IsPublic, dto.Price, userId);
                return NoContent();
            }
            catch(InvalidTemplateException ex)
            {
                return BadRequest(ex.Message);
            }
            catch (TemplateOwnedByOtherUserException ex)
            {
                return StatusCode(StatusCodes.Status403Forbidden, ex.Message);
            }
            catch (TemplateDoesNotExistException ex)
            {
                return NotFound(ex.Message);
            }
        }

        [HttpPut("{id}/preview")]
        [EnableRateLimiting(RateLimitPolicies.Uploads)]
        [RequestSizeLimit(ImageService.MaxRequestSize)]
        [RequestFormLimits(MultipartBodyLengthLimit = ImageService.MaxRequestSize)]
        public async Task<IActionResult> UploadPreview(int id, IFormFile file)
        {
            if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out int userId))
            {
                return Unauthorized("User ID claims is missing or is invalid.");
            }

            try
            {
                var previewImagePath = await _updateTemplateService.UpdatePreviewAsync(id, file, userId);
                return Ok(new { previewImagePath });
            }
            catch (InvalidImageException ex)
            {
                return BadRequest(new { message = ex.Message });
            }
            catch (TemplateOwnedByOtherUserException ex)
            {
                return StatusCode(StatusCodes.Status403Forbidden, ex.Message);
            }
            catch (TemplateDoesNotExistException ex)
            {
                return NotFound(ex.Message);
            }
        }


        // update template details (name + desc)
        [HttpPut("{id}/details")]
        public async Task<IActionResult> UpdateDetails(int id, EditTemplateDetailsDto dto)
        {
            if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out int userId))
            {
                return Unauthorized("User ID claim is missing or is invalid.");
            }

            try
            {
                await _updateTemplateService.UpdateDetailsAsync(id, dto, userId);
                return NoContent();
            }
            catch (InvalidTemplateException ex)
            {
                return BadRequest(ex.Message);
            }
            catch (TemplateDoesNotExistException ex)
            {
                return NotFound(ex.Message);
            }
        }

        [HttpDelete("{id}")]
        public async Task<IActionResult> Delete(int id)
        {
            if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out int userId))
            {
                return Unauthorized("User ID claims is missing or is invalid.");
            }

            try
            {
                await _updateTemplateService.DeleteAsync(id, userId);
                return NoContent();
            }
            catch (TemplateDoesNotExistException ex)
            {
                return NotFound(ex.Message);
            }
            catch (TemplateOwnedByOtherUserException ex)
            {
                return StatusCode(StatusCodes.Status403Forbidden, ex.Message);
            }
            catch (TemplateLockedException ex)
            {
                return Conflict(ex.Message);
            }
        }
    }
}
