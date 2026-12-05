namespace PCBForge.backend.Models.DTOs
{
    public interface IBoardContent
    {
        BoardSizeDto Board { get; }
        List<PlacedComponentDto> PlacedComponents { get; }
        List<TraceDto> Traces { get; }
        List<ViaDto> Vias { get; }
        List<BoardTextDto> Texts { get; }
    }
}
