using Npgsql.Replication;

namespace PCBForge.backend.Models.DTOs
{
    public record StoredBoardData
    {
        public int Version { get; init; }
        public BoardSizeDto Board { get; init; } = null!;
        public List<PlacedComponentDto> PlacedComponents { get; init; } = [];
    }
}
