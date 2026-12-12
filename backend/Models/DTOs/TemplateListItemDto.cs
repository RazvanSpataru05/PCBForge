using System.ComponentModel.DataAnnotations;

namespace PCBForge.backend.Models.DTOs
{
    public record TemplateListItemDto
    {
        [Required]
        public int Id { get; init; }

        [Required, MaxLength(255), MinLength(1)]
        public string Name { get; init; } = null!;

        [MaxLength(2000)]
        public string? Description { get; init; } 
        public string? PreviewImagePath { get; init; } 

        [Required]
        public DateTime CreatedAt { get; init; }
        [Required]
        public DateTime UpdatedAt { get; init; }
        public bool IsPublic { get; init; }
        public int VersionCount { get; init; }
        public decimal? Price { get; init; }
    }
}
