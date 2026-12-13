using System.ComponentModel.DataAnnotations;
using System.Data;

namespace PCBForge.backend.Utils
{
    [AttributeUsage(AttributeTargets.Property | AttributeTargets.Parameter | AttributeTargets.Field)]
    public class StrongPasswordAttribute : ValidationAttribute
    {
        public const int MinLength = 8;
        public const int MaxLength = 128;

        protected override ValidationResult? IsValid(object? value, ValidationContext validationContext)
        {
            if (value is not string password)
                return ValidationResult.Success;

            if (password.Length > MaxLength)
                return new ValidationResult($"Password must be at most {MaxLength} characters long.");

            var missing = new List<string>();
            if (password.Length < MinLength) missing.Add($"at least {MinLength} characters");
            if (!password.Any(char.IsAsciiLetterUpper)) missing.Add("an uppercase letter");
            if (!password.Any(char.IsAsciiLetterLower)) missing.Add("a lowercase letter");
            if (!password.Any(char.IsAsciiDigit)) missing.Add("a digit");
            if (password.All(char.IsAsciiLetterOrDigit)) missing.Add("a symbol");

            if (missing.Count == 0)
                return ValidationResult.Success;

            var list = missing.Count == 1
                ? missing[0]
                : string.Join(", ", missing.Take(missing.Count - 1)) + " and " + missing[^1];

            return new ValidationResult($"Password needs {list}.");
        }
    }
}
