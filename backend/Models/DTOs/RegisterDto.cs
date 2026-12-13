using System.ComponentModel.DataAnnotations;
using PCBForge.backend.Utils;

namespace PCBForge.backend.Models.DTOs
{
    public record RegisterDto
    (
        [Required, StringLength(50, MinimumLength = 2)] string FirstName,
        [Required, StringLength(50, MinimumLength = 2)] string LastName,

        [Required, StringLength(255)]
        [RegularExpression(@"^[^@\s]+@[^@\s]+\.[^@\s]+$",
            ErrorMessage = "Invalid email.")]
        string Email,

        [Required, StrongPassword]
        string Password
    )
    {
        public string? CaptchaToken { get; init; }
    }
}
