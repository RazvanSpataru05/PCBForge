using System.ComponentModel.DataAnnotations;

namespace PCBForge.backend.Models
{
    public class User
    {
        public int Id { get; set; }
        [MaxLength(50)]
        public required string FirstName { get; set; }
        [MaxLength(50)]
        public required string LastName { get; set; }
        [MaxLength(255)]
        public required string Email { get; set; }
        [MaxLength(255)]
        public required string PasswordHash { get; set; }
        public int RoleId { get; set; }
        [MaxLength(255)]
        public string? AvatarPath { get; set; }
        public DateTime CreatedAt { get; set; }
        public Role Role { get; set; } = null!;
        public ICollection<Template> Templates { get; set; } = [];

    }
}
