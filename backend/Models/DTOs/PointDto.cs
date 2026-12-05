using System.ComponentModel.DataAnnotations;

namespace PCBForge.backend.Models.DTOs
{
    public record PointDto
    {
        [Range(-1000, 1000)]
        public double X { get; init; }

        [Range(-1000, 1000)]
        public double Y { get; init; }
    }
}
