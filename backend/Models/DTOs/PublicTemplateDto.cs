namespace PCBForge.backend.Models.DTOs
{
    public record PublicTemplateDto
    {
        public int Id { get; init; }
        public string Name { get; init; } = null!;
        public string? Description { get; init; }
        public string? PreviewImagePath { get; init; }
        public string AuthorName { get; init; } = null!;
        public DateTime CreatedAt { get; init; }
        public bool CanOpen { get; init; }
        public bool IsOwner { get; init; }
        public decimal? Price { get; init; }
        public int VersionCount { get; init; }
    }
}
