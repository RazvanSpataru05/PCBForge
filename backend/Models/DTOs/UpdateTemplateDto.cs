using System.ComponentModel.DataAnnotations;

namespace PCBForge.backend.Models.DTOs
{
    public record UpdateTemplateDto
    {
        [Required]
        public BoardSizeDto Board { get; init; } = null!;

        [Required, MaxLength(1000)]
        public List<PlacedComponentDto> PlacedComponents { get; init; } = null!;
    }
}
