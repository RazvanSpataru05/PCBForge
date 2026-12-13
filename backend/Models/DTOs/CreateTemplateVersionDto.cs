using System.ComponentModel.DataAnnotations;

namespace PCBForge.backend.Models.DTOs
{
    public record CreateTemplateVersionDto : BoardContentDto
    {
        [StringLength(100)]
        public string? Name { get; init; }
    }
}