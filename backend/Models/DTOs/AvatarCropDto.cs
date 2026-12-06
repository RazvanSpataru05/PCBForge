using System.ComponentModel.DataAnnotations;

namespace PCBForge.backend.Models.DTOs
{
    public record AvatarCropDto
    {
        [Range(0, 100_000)]
        public int X { get; init; }

        [Range(0, 100_000)]
        public int Y { get; init; }

        [Range(1, 100_000)]
        public int Size { get; init; }
    }
}
