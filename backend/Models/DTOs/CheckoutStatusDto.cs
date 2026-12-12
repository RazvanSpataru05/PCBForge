namespace PCBForge.backend.Models.DTOs
{
    public record CheckoutStatusDto
    {
        public string Status { get; init; } = null!;
        public int TemplateId { get; init; }
        public string? TemplateName { get; init; }
    }
}
