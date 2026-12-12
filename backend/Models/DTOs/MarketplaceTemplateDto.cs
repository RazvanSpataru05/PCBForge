namespace PCBForge.backend.Models.DTOs
{
    public record MarketplaceTemplateDto
    {
        public int Id { get; set; }
        public string Name { get; init; } = null!;
        public string? Description { get; init; }
        public string? PreviewImagePath { get; init; }
        public string AuthorName { get; init;  } = null!;
        public DateTime CreatedAt { get; init; }
        public int VersionCount { get; init; }
        public decimal? Price { get; init; }
        public bool IsOwner { get; init; }
        public bool IsPurchased { get; init; }
        public bool CanOpen { get; init; }
        public double? Width { get; init; }
        public double? Height { get; init; }
        public int? Layers { get; init; }
        public int? PartCount { get; init; }
    }
}
