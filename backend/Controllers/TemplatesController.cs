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

        public TemplatesController(ICreateTemplateService createTemplateService)
        {
            _createTemplateService = createTemplateService;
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
    }
}
