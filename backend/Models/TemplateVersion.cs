using System.ComponentModel.DataAnnotations;

namespace PCBForge.backend.Models
{
    public class TemplateVersion
    {
        public int Id { get; set; }
        public int TemplateId { get; set; }
        public int VersionNumber { get; set; }
        [MaxLength(100)]
        public required string Name { get; set; }
        public required string BoardData { get; set; }
        public DateTime CreatedAt { get; set; }
        public Template Template { get; set; } = null!;
    }
}