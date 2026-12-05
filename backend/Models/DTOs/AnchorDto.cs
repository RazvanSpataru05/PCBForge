using System.ComponentModel.DataAnnotations;

namespace PCBForge.backend.Models.DTOs
{
    public record AnchorDto
    {
        [Required, RegularExpression("^(pad|via|trace)$")]
        public string Type { get; init; } = null!;

        [StringLength(64)]
        public string? Id { get; init; }

        [StringLength(64)]
        public string? Part { get; init; }

        [Range(0, 1000)]
        public int? Pad { get; init; }
    }
}