using Microsoft.EntityFrameworkCore;

namespace PCBForge.backend.Models
{
    public class ComponentPrice
    {
        public int Id { get; set; }
        public int ComponentId { get; set; }
        [Precision(10, 2)]
        public decimal Price { get; set; }
        public DateTime ValidFrom { get; set; }
        public Component Component { get; set; } = null!;
    }
}
