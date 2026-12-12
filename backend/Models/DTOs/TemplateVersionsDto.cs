namespace PCBForge.backend.Models.DTOs
{
    public record TemplateVersionsDto
    {
        public bool CanEdit { get; init; }
        public List<TemplateVersionListItemDto> Versions { get; init; } = [];
        public bool IsOwner { get; init; }
    }
}