using Microsoft.AspNetCore.Mvc;
using PCBForge.backend.Models.DTOs;
using PCBForge.backend.Repositories;

namespace PCBForge.backend.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class ComponentsController : ControllerBase
    {
        private readonly IComponentRepository _componentRepository;

        public ComponentsController(IComponentRepository componentRepository)
        {
            _componentRepository = componentRepository;
        }

        [HttpGet]
        public async Task<IActionResult> GetAll()
        {
            var componenets = await _componentRepository.GetAllAsync();
            var prices = await _componentRepository.GetCurrentPricesAsync();

            var result = componenets.Select(c => new ComponentDto
            {
                Id = c.Id,
                Name = c.Name,
                Footprint = c.Footprint,
                TypeId = c.TypeId,
                Type = c.Type.Name,
                ImagePath = c.Type.ImagePath,
                Price = prices.TryGetValue(c.Id, out var price) ? price : null
            });

            return Ok(result);
        }
    }
}
