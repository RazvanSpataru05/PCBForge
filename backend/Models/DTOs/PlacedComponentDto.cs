
using System.ComponentModel.DataAnnotations;

namespace PCBForge.backend.Models.DTOs
{
    public record PlacedComponentDto
    {
        [Required, StringLength(64, MinimumLength = 1)]
        public string InstanceId { get; init; } = null!;

        public int ComponentId { get; init; }

        [Range(-1000, 1000)]
        public double X { get; init; }
        
        [Range(-1000, 1000)]
        public double Y { get; init; }

        [Range(-90, 90)]
        public int Rotation { get; init; }
    }
}
