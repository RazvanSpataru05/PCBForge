using Microsoft.AspNetCore.Mvc;
using PCBForge.backend.Services;

namespace PCBForge.backend.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class ImagesController : ControllerBase
    {
        private readonly IImageService _imageService;

        public ImagesController(IImageService imageService)
        {
            _imageService = imageService;
        }

        [HttpGet("{folder}/{fileName}")]
        public IActionResult Get(string folder, string fileName)
        {
            var path = _imageService.GetPhysicalPath(folder, fileName);
            if (path == null || !System.IO.File.Exists(path))
            {
                return NotFound();
            }

            Response.Headers.CacheControl = "public, max-age=31536000, immutable";
            Response.Headers["X-Content-Type-Options"] = "nosniff";

            var contentType = fileName.EndsWith(".png") ? "image/png" : "image/jpeg";
            return PhysicalFile(path, contentType);
        }
    }
}
