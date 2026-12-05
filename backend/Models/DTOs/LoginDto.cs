using System.ComponentModel.DataAnnotations;

namespace PCBForge.backend.Models.DTOs
{
    public record LoginDto
    (
        [Required] string Email,
        [Required] string Password
    );
}
