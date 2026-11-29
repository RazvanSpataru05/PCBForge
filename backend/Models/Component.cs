namespace PCBForge.backend.Models
{
    public class Component
    {
        public int Id { get; set; }
        public int TypeId { get; set; }
        public required string Name { get; set; }
        public required string Footprint { get; set; }
        public ComponentType Type { get; set; } = null!;
    }
}
