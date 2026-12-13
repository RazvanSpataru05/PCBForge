using System.ComponentModel.DataAnnotations;

namespace PCBForge.backend.Models.DTOs
{
    public record CreateTemplateDto : BoardContentDto
    {
        [Required, StringLength(255, MinimumLength = 1)]
        public string Name { get; init; } = null!;

        [StringLength(2000)]
        public string? Description { get; init; }
    }
}
