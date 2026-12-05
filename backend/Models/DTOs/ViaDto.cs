using System.ComponentModel.DataAnnotations;

namespace PCBForge.backend.Models.DTOs
{
    public record ViaDto
    {
        [Required, StringLength(64, MinimumLength = 1)]
        public string Id { get; init; } = null!;

        [Range(-1000, 1000)]
        public double X { get; init; }

        [Range(-1000, 1000)]
        public double Y { get; init; }

        [Required, RegularExpression("^(top|in1|in2|bottom)$")]
        public string From { get; init; } = null!;

        [Required, RegularExpression("^(top|in1|in2|bottom)$")]
        public string To { get; init; } = null!;

        [Range(0.2, 2.0)]
        public double Diameter { get; init; }

        [Range(0.1, 1.5)]
        public double Drill { get; init; }
    }
}
