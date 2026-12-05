using Microsoft.EntityFrameworkCore;
using System.ComponentModel.DataAnnotations;

namespace PCBForge.backend.Models
{
    public class Purchase
    {
        public int Id { get; set; }
        public int UserId { get; set; }
        public int TemplateId { get; set; }
        [Precision(10, 2)]
        public decimal PricePaid { get; set; }
        [MaxLength(255)]
        public required string PaymentReference { get; set; }
        [MaxLength(255)]
        public required string Status { get; set; }
        public DateTime PurchasedAt { get; set; }
        public User User { get; set; } = null!;
        public Template Template { get; set; } = null!;
    }
}
