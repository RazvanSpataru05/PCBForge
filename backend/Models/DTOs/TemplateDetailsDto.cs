using System.ComponentModel.DataAnnotations;

namespace PCBForge.backend.Models.DTOs
{
    public record TemplateDetailsDto
    {
        [Required]
        public int Id { get; init; }

        [Required, StringLength(255, MinimumLength = 1)]
        public string Name { get; init; } = null!;

        [MaxLength(2000)]
        public string? Description { get; init; }

        [Required]
        public BoardSizeDto Board { get; init; } = null!;

        [Required, MaxLength(1000)]
        public List<PlacedComponentDto> PlacedComponents { get; init; } = [];
        public List<TraceDto> Traces { get; init; } = [];
        public List<ViaDto> Vias { get; init; } = [];
        public List<BoardTextDto> Texts { get; init; } = [];

    }
}
