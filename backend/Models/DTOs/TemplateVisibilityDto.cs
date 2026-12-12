using System.ComponentModel.DataAnnotations;

namespace PCBForge.backend.Models.DTOs
{
    public record TemplateVisibilityDto
    {
        public bool IsPublic { get; init; }

        [Range(0, 20)]
        public decimal? Price { get; init; }
    }
}
