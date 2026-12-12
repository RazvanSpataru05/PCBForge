using PCBForge.backend.Utils;
using Microsoft.Extensions.Options;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace PCBForge.backend.Services
{
    public class TurnstileCaptchaService : ICaptchaService
    {
        public const int MaxTokenLength = 2048;

        private readonly HttpClient _httpClient;
        private readonly TurnstileSettings _settings;
        private readonly ILogger<TurnstileCaptchaService> _logger;

        public TurnstileCaptchaService(
            HttpClient httpClient, 
            IOptions<TurnstileSettings> settings,
            ILogger<TurnstileCaptchaService> logger)
        {
            _httpClient = httpClient;
            _settings = settings.Value;
            _logger = logger;
        }

        public async Task<bool> VerifyAsync(string? token, string? remoteIp, CancellationToken ct = default)
        {
            if (string.IsNullOrWhiteSpace(token) || token.Length > MaxTokenLength)
            {
                return false;
            }

            if (string.IsNullOrWhiteSpace(_settings.SecretKey))
            {
                _logger.LogError("Turnstile secret key is not configured.");
                return false;
            }

            var fields = new Dictionary<string, string>
            {
                ["secret"] = _settings.SecretKey,
                ["response"] = token
            };

            if (!string.IsNullOrWhiteSpace(remoteIp))
            {
                fields["remoteip"] = remoteIp;
            }

            try
            {
                using var response = await _httpClient.PostAsync(
                    _settings.VerifyUrl, new FormUrlEncodedContent(fields), ct);

                if (!response.IsSuccessStatusCode)
                {
                    _logger.LogWarning("Turnstile verification returned {StatusCode}.", (int)response.StatusCode);
                    return false;
                }

                var result = await response.Content.ReadFromJsonAsync<TurnstileResponse>(ct);
                if (result?.Success != true)
                {
                    _logger.LogInformation("Turnstile rejected a token: {Errors}.",
                        string.Join(", ", result?.ErrorCodes ?? []));
                    return false;
                }

                return true;
            }
            catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or JsonException)
            {
                _logger.LogWarning(ex, "Turnstile verification could not be completed.");
                return false;
            }
        }

            private sealed record TurnstileResponse(
                [property: JsonPropertyName("success")] bool Success,
                [property: JsonPropertyName("error-codes")] string[]? ErrorCodes);
    }
}
