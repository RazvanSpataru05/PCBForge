using System.ComponentModel.DataAnnotations;

namespace PCBForge.backend.Models.DTOs
{
    public record CreateTemplateDto
    {
        [Required, StringLength(255, MinimumLength = 1)]
        public string Name { get; init; } = null!;

        [StringLength(2000)]
        public string? Description { get; init; }

        [Required]
        public BoardSizeDto Board { get; init; } = null!;

        [Required, MaxLength(1000)]
        public List<PlacedComponentDto> PlacedComponents { get; init; } = null!;
    }
}
