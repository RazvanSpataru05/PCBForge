namespace PCBForge.backend.Models
{
    public class ComponentType
    {
        public int Id { get; set; }
        public required string Name {  get; set; }
        public string? ImagePath { get; set; }
    }
}
