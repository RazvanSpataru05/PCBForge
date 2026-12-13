using System.ComponentModel.DataAnnotations;
using PCBForge.backend.Utils;

namespace PCBForge.Tests.Validation;

public class StrongPasswordTests
{
    private static string? Error(string password)
    {
        var attribute = new StrongPasswordAttribute();
        return attribute.GetValidationResult(password, new ValidationContext(new object()))?.ErrorMessage;
    }

    [Theory]
    [InlineData("Secret1!x")]
    [InlineData("Aa1!Aa1!")]
    [InlineData("Ünïcode-Pass1")]
    public void Password_that_meets_every_rule_is_valid(string password)
    {
        Assert.Null(Error(password));
    }

    [Theory]
    [InlineData("Ab1!x", "Password needs at least 8 characters.")]
    [InlineData("alllowercase1!", "Password needs an uppercase letter.")]
    [InlineData("ALLUPPERCASE1!", "Password needs a lowercase letter.")]
    [InlineData("NoDigitsHere!", "Password needs a digit.")]
    [InlineData("NoSymbols123", "Password needs a symbol.")]
    public void Each_missing_rule_gets_its_own_message(string password, string expected)
    {
        Assert.Equal(expected, Error(password));
    }

    [Fact]
    public void Several_missing_rules_are_listed_together()
    {
        Assert.Equal("Password needs at least 8 characters, an uppercase letter, a digit and a symbol.", Error("abc"));
    }

    [Fact]
    public void Password_longer_than_128_characters_is_rejected()
    {
        Assert.Equal("Password must be at most 128 characters long.", Error("Aa1!" + new string('x', 125)));
    }
}
