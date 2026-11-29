using System.ComponentModel.DataAnnotations;

namespace PCBForge.backend.Models.DTOs
{
    public record BoardSizeDto
    {
        [Range(1, 500)]
        public double Width { get; init; }

        [Range(1, 500)]
        public double Height { get; init; }
    }
}
