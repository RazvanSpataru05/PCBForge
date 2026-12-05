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
    [Route("api/templates/{templateId:int}/versions")]
    public class TemplateVersionsController : ControllerBase
    {
        private readonly ITemplateVersionService _versionService;

        public TemplateVersionsController(ITemplateVersionService versionService)
        {
            _versionService = versionService;
        }

        [HttpGet]
        public async Task<IActionResult> GetAll(int templateId)
        {
            if (!TryGetUserId(out int userId))
            {
                return Unauthorized("User ID claim is missing or is invalid.");
            }

            try
            {
                return Ok(await _versionService.GetAllAsync(templateId, userId));
            }
            catch (AppException ex)
            {
                return ToErrorResult(ex);
            }
        }

        [HttpGet("{versionId:int}")]
        public async Task<IActionResult> Get(int templateId, int versionId)
        {
            if (!TryGetUserId(out int userId))
            {
                return Unauthorized("User ID claim is missing or is invalid.");
            }

            try
            {
                return Ok(await _versionService.GetByIdAsync(templateId, versionId, userId));
            }
            catch (AppException ex)
            {
                return ToErrorResult(ex);
            }
        }

        [HttpPost]
        public async Task<IActionResult> Create(int templateId, CreateTemplateVersionDto dto)
        {
            if (!TryGetUserId(out int userId))
            {
                return Unauthorized("User ID claim is missing or is invalid.");
            }

            try
            {
                int versionId = await _versionService.CreateAsync(templateId, dto, userId);
                return StatusCode(StatusCodes.Status201Created, versionId);
            }
            catch (AppException ex)
            {
                return ToErrorResult(ex);
            }
        }

        [HttpPut("{versionId:int}")]
        public async Task<IActionResult> Update(int templateId, int versionId, UpdateTemplateDto dto)
        {
            if (!TryGetUserId(out int userId))
            {
                return Unauthorized("User ID claim is missing or is invalid.");
            }

            try
            {
                await _versionService.UpdateAsync(templateId, versionId, dto, userId);
                return NoContent();
            }
            catch (AppException ex)
            {
                return ToErrorResult(ex);
            }
        }

        [HttpDelete("{versionId:int}")]
        public async Task<IActionResult> Delete(int templateId, int versionId)
        {
            if (!TryGetUserId(out int userId))
            {
                return Unauthorized("User ID claim is missing or is invalid.");
            }

            try
            {
                await _versionService.DeleteAsync(templateId, versionId, userId);
                return NoContent();
            }
            catch (AppException ex)
            {
                return ToErrorResult(ex);
            }
        }

        private bool TryGetUserId(out int userId)
        {
            return int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out userId);
        }

        private IActionResult ToErrorResult(AppException ex)
        {
            return ex switch
            {
                TemplateDoesNotExistException or VersionDoesNotExistException => NotFound(ex.Message),
                TemplateOwnedByOtherUserException => StatusCode(StatusCodes.Status403Forbidden, ex.Message),
                TemplateLockedException => Conflict(ex.Message),
                _ => BadRequest(ex.Message)
            };
        }
    }
}