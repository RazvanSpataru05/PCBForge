using System.ComponentModel.DataAnnotations;

namespace PCBForge.backend.Models.DTOs
{
    public record TraceDto
    {
        [Required, StringLength(64, MinimumLength = 1)]
        public string Id { get; init; } = null!;

        [Required, RegularExpression("^(top|in1|in2|bottom)$")]
        public string Layer { get; init; } = null!;

        [Range(0.1, 2.0)]
        public double Width { get; init; }

        [Required, MinLength(2), MaxLength(500)]
        public List<PointDto> Points { get; init; } = null!;

        public AnchorDto? Start { get; init; }
        public AnchorDto? End { get; init;  }
    }
}
