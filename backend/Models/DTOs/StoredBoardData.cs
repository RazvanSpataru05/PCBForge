namespace PCBForge.backend.Models.DTOs
{
    public record StoredBoardData
    {
        public int Version { get; init; }
        public BoardSizeDto Board { get; init; } = null!;
        public List<PlacedComponentDto> PlacedComponents { get; init; } = [];
        public List<TraceDto> Traces { get; init; } = [];
        public List<ViaDto> Vias { get; init; } = [];
        public List<BoardTextDto> Texts { get; init; } = [];

    }
}
