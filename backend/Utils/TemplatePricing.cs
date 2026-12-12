namespace PCBForge.backend.Utils
{
    public static class TemplatePricing
    {
        public const decimal MinPaidPrice = 0.50m;
        public const decimal MaxPrice = 20.00m;
        public const string InvalidPriceMessage = "Price must be 0 or between 0.50 and 20.00 EUR.";

        public static bool IsValid(decimal price)
        {
            if (decimal.Round(price, 2) != price)
            {
                return false;
            }

            return price == 0 || (price >= MinPaidPrice && price <= MaxPrice);
        }

        public static long ToCents(decimal price) => (long)(price * 100);
    }
}
