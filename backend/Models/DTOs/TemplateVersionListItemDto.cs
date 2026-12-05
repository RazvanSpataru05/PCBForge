namespace PCBForge.backend.Models.DTOs
{
    public record TemplateVersionListItemDto
    {
        public int Id { get; init; }
        public int VersionNumber { get; init; }
        public string Name { get; init; } = null!;
        public DateTime CreatedAt { get; init; }
    }
}