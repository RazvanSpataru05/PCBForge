namespace PCBForge.backend.Models.DTOs
{
    public record ComponentDto
    {
        public int Id { get; init; }
        public string Name { get; init; } = null!;
        public int TypeId { get; init; }
        public string TypeName{ get; init; } = null!;
        public string? ImagePath { get; init; }
    }
}