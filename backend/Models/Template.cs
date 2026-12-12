using System.ComponentModel.DataAnnotations;

namespace PCBForge.backend.Models
{
    public class Template
    {
        public int Id { get; set; }
        public int OwnerId { get; set; }
        [MaxLength(255)]
        public required string Name { get; set; }
        public string? Description { get; set; }
        [MaxLength(255)]
        public required string PreviewImagePath { get; set; }
        public DateTime CreatedAt { get; set; }
        public DateTime UpdatedAt { get; set; }
        public bool IsPublic { get; set; }
        public User Owner { get; set; } = null!;
        public ICollection<TemplatePrice> TemplatePrices { get; set; } = [];
        public ICollection<TemplateVersion> Versions { get; set; } = [];
        public bool HiddenByAdmin { get; set; }
    }
}
