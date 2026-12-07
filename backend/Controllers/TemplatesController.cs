using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PCBForge.backend.Exceptions;
using PCBForge.backend.Models.DTOs;
using PCBForge.backend.Services;
using System.Security.Claims;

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

        public TemplatesController(
            ICreateTemplateService createTemplateService,
            IUpdateTemplateService updateTemplateService,
            IGetTemplateService getTemplateService)
        {
            _createTemplateService = createTemplateService;
            _updateTemplateService = updateTemplateService;
            _getTemplateService = getTemplateService;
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
                return StatusCode(StatusCodes.Status201Created, templateId);
            }
            catch (InvalidTemplateException ex)
            {
                return StatusCode(StatusCodes.Status400BadRequest, ex.Message);
            }
        }

        [HttpPut("{id}")]
        public async Task<IActionResult> Put(int id, UpdateTemplateDto dto)
        {
            if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out int userId))
            {
                return Unauthorized("User ID claim is missing or is invalid.");
            }

            try
            {
                await _updateTemplateService.UpdateAsync(id, dto, userId);

            }
            catch (InvalidTemplateException ex)
            {
                return StatusCode(StatusCodes.Status400BadRequest, ex.Message);
            }
            catch (TemplateOwnedByOtherUserException ex)
            {
                return StatusCode(StatusCodes.Status403Forbidden, ex.Message);
            }
            catch (TemplateDoesNotExistException ex)
            {
                return StatusCode(StatusCodes.Status404NotFound, ex.Message);
            }
            catch (TemplateLockedException ex)
            {
                return StatusCode(StatusCodes.Status409Conflict, ex.Message);
            }

            return StatusCode(StatusCodes.Status204NoContent);
        }

        // get a template by its id
        [HttpGet("{id}")]
        public async Task<IActionResult> Get(int id)
        {
            if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out int userId))
            {
                return Unauthorized("User ID claim is missing or is invalid.");
            }

            try
            {
                var dto = await _getTemplateService.GetByIdAsync(id, userId);
                return Ok(dto);
            }
            catch (TemplateDoesNotExistException ex)
            {
                return StatusCode(StatusCodes.Status404NotFound, ex.Message);
            }
            catch (TemplateOwnedByOtherUserException ex)
            {
                return StatusCode(StatusCodes.Status403Forbidden, ex.Message);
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
                await _updateTemplateService.SetVisibilityAsync(id, dto.IsPublic, userId);
                return NoContent();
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
    }
}
