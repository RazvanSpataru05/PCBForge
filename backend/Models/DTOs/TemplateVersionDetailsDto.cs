namespace PCBForge.backend.Models.DTOs
{
    public record TemplateVersionDetailsDto
    {
        public int Id { get; init; }
        public int VersionNumber { get; init; }
        public string Name { get; init; } = null!;
        public DateTime CreatedAt { get; init; }
        public bool CanEdit { get; init; }
        public BoardSizeDto Board { get; init; } = null!;
        public List<PlacedComponentDto> PlacedComponents { get; init; } = [];
        public List<TraceDto> Traces { get; init; } = [];
        public List<ViaDto> Vias { get; init; } = [];
        public List<BoardTextDto> Texts { get; init; } = [];
    }
}