namespace PCBForge.backend.Models.DTOs
{
    public record PurchasedTemplateDto
    {
        public int Id { get; init; }
        public string Name { get; init; } = null!;
        public string? Description { get; init; }
        public string? PreviewImagePath { get; init; }
        public string AuthorName { get; init;  } = null!;
        public int VersionCount { get; init; }
        public decimal PricePaid {  get; init; }
        public DateTime PurchasedAt { get; init; }
    }
}
