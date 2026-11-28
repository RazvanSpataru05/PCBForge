namespace PCBForge.backend.Models.DTOs
{
    public record ComponentTypeDto
    {
        public int Id { get; init; }
        public string Name { get; init; } = null!;
        public string? ImagePath { get; init; }
    }
}
