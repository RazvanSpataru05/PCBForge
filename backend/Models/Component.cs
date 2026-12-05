using System.ComponentModel.DataAnnotations;

namespace PCBForge.backend.Models
{
    public class Component
    {
        public int Id { get; set; }
        public int TypeId { get; set; }
        [MaxLength(100)]
        public required string Name { get; set; }
        [MaxLength(50)]
        public required string Footprint { get; set; }
        public ComponentType Type { get; set; } = null!;
    }
}
