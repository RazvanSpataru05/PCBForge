namespace PCBForge.backend.Services
{
    public interface ICaptchaService
    {
        public Task<bool> VerifyAsync(string? token, string? remoteIp, CancellationToken ct = default);
    }
}
