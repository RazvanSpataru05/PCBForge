using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PCBForge.backend.Services;

namespace PCBForge.backend.Models.DTOs
{
    [ApiController]
    [Route("api/[controller]")]
    public class ComponentsController : ControllerBase
    {
        private readonly IComponentRepository _repository;

        public ComponentsController(IComponentRepository repistory)
        {
            _repository = repistory;
        }

        [HttpGet]
        public async Task<IActionResult> GetAll()
        {
            var componenets = await _repository.GetAllAsync();

            var result = componenets.Select(c => new ComponentDto
               {
                Id = c.Id,
                Name = c.Name,
                Footprint = c.Footprint,
                TypeId = c.TypeId,
                Type = c.Type.Name,
                ImagePath = c.Type.ImagePath
                });

            return Ok(result);
        }

        [HttpGet("types")]
        public async Task<IActionResult> GetTypes()
        {
            var types = await _repository.GetTypesAsync();

            return Ok(types.Select(t => new ComponentTypeDto
            {
                Id = t.Id,
                Name = t.Name,
                ImagePath = t.ImagePath
            }));
        }
    }
}
