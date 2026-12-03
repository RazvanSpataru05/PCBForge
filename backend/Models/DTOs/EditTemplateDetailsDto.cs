using System.ComponentModel.DataAnnotations;

namespace PCBForge.backend.Models.DTOs
{
    public record EditTemplateDetailsDto
    {
        [Required, StringLength(255, MinimumLength = 1)]
        public string Name { get; init; } = null!;

        [MaxLength(2000)]
        public string? Description { get; init; }
    }
}
