using System.ComponentModel.DataAnnotations;

namespace PCBForge.backend.Models
{
    public class Role
    {
        public int Id { get; set; }
        [MaxLength(30)]
        public required string Name { get; set; }
        public ICollection<User> Users { get; set; } = [];
    }
}
