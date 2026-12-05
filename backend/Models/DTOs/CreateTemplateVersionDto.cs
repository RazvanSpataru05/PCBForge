using System.ComponentModel.DataAnnotations;

namespace PCBForge.backend.Models.DTOs
{
    public record CreateTemplateVersionDto : IBoardContent
    {
        [StringLength(100)]
        public string? Name { get; init; }

        [Required]
        public BoardSizeDto Board { get; init; } = null!;

        [Required, MaxLength(1000)]
        public List<PlacedComponentDto> PlacedComponents { get; init; } = null!;

        [MaxLength(2000)]
        public List<TraceDto> Traces { get; init; } = [];

        [MaxLength(1000)]
        public List<ViaDto> Vias { get; init; } = [];

        [MaxLength(100)]
        public List<BoardTextDto> Texts { get; init; } = [];
    }
}