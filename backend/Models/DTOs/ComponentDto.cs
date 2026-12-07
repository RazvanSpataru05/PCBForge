namespace PCBForge.backend.Models.DTOs
{
    public record ComponentDto
    {
        public int Id { get; init; }
        public string Name { get; init; } = null!;
        public string Footprint { get; init; } = null!;
        public int TypeId { get; init; }
        public string Type{ get; init; } = null!;
        public string? ImagePath { get; init; }
        public decimal? Price { get; init; }
    }
}