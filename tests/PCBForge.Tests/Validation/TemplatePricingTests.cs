using PCBForge.backend.Utils;

namespace PCBForge.Tests.Validation;

public class TemplatePricingTests
{
    [Theory]
    [InlineData("0")]
    [InlineData("0.50")]
    [InlineData("1")]
    [InlineData("12.99")]
    [InlineData("20.00")]
    public void Free_and_prices_between_the_limits_are_valid(string price)
    {
        Assert.True(TemplatePricing.IsValid(decimal.Parse(price, System.Globalization.CultureInfo.InvariantCulture)));
    }

    [Theory]
    [InlineData("0.01")]
    [InlineData("0.49")]
    [InlineData("20.01")]
    [InlineData("100")]
    [InlineData("-1")]
    [InlineData("4.999")]
    [InlineData("1.005")]
    public void Prices_outside_the_limits_or_with_fractions_of_a_cent_are_invalid(string price)
    {
        Assert.False(TemplatePricing.IsValid(decimal.Parse(price, System.Globalization.CultureInfo.InvariantCulture)));
    }

    [Theory]
    [InlineData("0.50", 50)]
    [InlineData("12.99", 1299)]
    [InlineData("20", 2000)]
    public void Prices_convert_to_whole_cents_without_rounding_errors(string price, long cents)
    {
        Assert.Equal(cents, TemplatePricing.ToCents(decimal.Parse(price, System.Globalization.CultureInfo.InvariantCulture)));
    }
}
