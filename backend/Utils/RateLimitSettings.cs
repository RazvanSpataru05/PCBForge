namespace PCBForge.backend.Utils
{
    public class RateLimitSettings
    {
        public const string SectionName = "RateLimiting";

        public RateLimitRule Auth { get; set; } = new()
        {   
            PermitLimit = 10,
            WindowSeconds = 60
        };
        public RateLimitRule Uploads { get; set; } = new()
        { 
            PermitLimit = 10,
            WindowSeconds = 60
        };
        public RateLimitRule Writes { get; set; } = new() 
        { 
            PermitLimit = 60,
            WindowSeconds = 60
        };
        public RateLimitRule Global { get; set; } = new()
        { 
            PermitLimit = 300,
            WindowSeconds = 60
        };
    }

    public class RateLimitRule
    {
        public int PermitLimit { get; set; }
        public int WindowSeconds { get; set; }
    }
}