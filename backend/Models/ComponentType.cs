using System.ComponentModel.DataAnnotations;

namespace PCBForge.backend.Models
{
    public class ComponentType
    {
        public int Id { get; set; }
        [MaxLength(50)]
        public required string Name {  get; set; }
        [MaxLength(100)]
        public string? ImagePath { get; set; }
    }
}
