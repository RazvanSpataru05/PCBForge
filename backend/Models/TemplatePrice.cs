using Microsoft.EntityFrameworkCore;

namespace PCBForge.backend.Models
{
    public class TemplatePrice
    {
        public int Id { get; set; }
        public int TemplateId { get; set; }
        [Precision(10, 2)]
        public decimal Price { get; set; }
        public DateTime ValidFrom { get; set; }
    }
}
