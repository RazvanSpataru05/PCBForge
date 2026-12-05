using System.ComponentModel.DataAnnotations;

namespace PCBForge.backend.Models.DTOs
{
    public record BoardTextDto
    {
        [Required, StringLength(64, MinimumLength = 1)]
        public string Id { get; init; } = null!;

        [Required, StringLength(64, MinimumLength = 1)]
        public string Content { get; init;  } = null!;

        [Range(-1000, 1000)]
        public double X { get; init; }

        [Range(-1000, 1000)]
        public double Y { get; init; }

        [Range(-100, 100)]
        public double Rotation { get; init; }

        [Range(0.5, 10)]
        public double Size { get; init;  }

        [Required, StringLength(64, MinimumLength = 1)]
        public string Side { get; init; } = null!;
    }
}
