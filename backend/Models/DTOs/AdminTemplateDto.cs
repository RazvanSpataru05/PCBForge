namespace PCBForge.backend.Models.DTOs
{
    public record AdminTemplateDto
    {
        public int Id { get; set; }
        public string Name { get; init; } = null!;
        public string? PreviewImagePath { get; init; }
        public string OwnerName { get; init; } = null!;
        public string OwnerEmail { get; init; } = null!;
        public bool IsPublic { get; init; }
        public bool IsSold { get; init; }
        public int VersionCount { get; init; }
        public DateTime CreatedAt { get; init; }
        public DateTime UpdatedAt { get; init; }
        public bool HiddenByAdmin { get; init; }
    }
}
