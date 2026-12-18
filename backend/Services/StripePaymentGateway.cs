using Microsoft.Extensions.Options;
using PCBForge.backend.Exceptions;
using PCBForge.backend.Utils;
using System.Globalization;
using System.Net;
using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;

namespace PCBForge.backend.Services
{
    public class StripePaymentGateway : IPaymentGateway
    {
        public const int SignatureToleranceSeconds = 300;
        private const string UnavailableMessage = "Payments are unavailable right now. Try again in a few minutes.";

        private static readonly HashSet<string> PaidCheckoutEvents =
            [
                "checkout.session.completed",
                "checkout.session.async_payment_succeeded"
            ];

        private readonly HttpClient _httpClient;
        private readonly StripeSettings _settings;
        private readonly TimeProvider _timeProvider;
        private readonly ILogger<StripePaymentGateway> _logger;

        public StripePaymentGateway(
            HttpClient httpClient,
            IOptions<StripeSettings> settings,
            TimeProvider timeProvider,
            ILogger<StripePaymentGateway> logger)
        {
            _httpClient = httpClient;
            _settings = settings.Value;
            _timeProvider = timeProvider;
            _logger = logger;
        }

        public async Task<CheckoutSession> CreateCheckoutSessionAsync(CheckoutRequest request, CancellationToken ct = default)
        {
            var fields = new Dictionary<string, string>
            {
                ["mode"] = "payment",
                ["ui_mode"] = "embedded_page",
                ["return_url"] = $"{_settings.SiteUrl.TrimEnd('/')}/checkout/complete?session_id={{CHECKOUT_SESSION_ID}}",
                ["line_items[0][quantity]"] = "1",
                ["line_items[0][price_data][currency]"] = "eur",
                ["line_items[0][price_data][unit_amount]"] = request.AmountCents.ToString(CultureInfo.InvariantCulture),
                ["line_items[0][price_data][product_data][name]"] = request.TemplateName,
                ["client_reference_id"] = request.UserId.ToString(CultureInfo.InvariantCulture),
                ["metadata[template_id]"] = request.TemplateId.ToString(CultureInfo.InvariantCulture),
                ["metadata[user_id]"] = request.UserId.ToString(CultureInfo.InvariantCulture),
                ["branding_settings[background_color]"] = "#262626",
                ["branding_settings[button_color]"] = "#2ee6a8",
                ["branding_settings[border_style]"] = "rounded"
            };

            using var message = CreateRequest(HttpMethod.Post, "/v1/checkout/sessions");
            message.Content = new FormUrlEncodedContent(fields);

            using var document = await SendAsync(message, ct)
                ?? throw new PaymentProviderException(UnavailableMessage);

            return ReadSession(document.RootElement)
                ?? throw new PaymentProviderException(UnavailableMessage);
        }

        public async Task<CheckoutSession?> GetCheckoutSessionAsync(string sessionId, CancellationToken ct = default)
        {
            using var message = CreateRequest(HttpMethod.Get, $"/v1/checkout/sessions/{Uri.EscapeDataString(sessionId)}");
            using var document = await SendAsync(message, ct);

            return document is null ? null : ReadSession(document.RootElement);
        }

        public CheckoutSession? ReadPaidCheckoutEvent(string payload, string? signatureHeader)
        {
            if (!IsSignatureValid(payload, signatureHeader))
            {
                throw new InvalidWebhookException("The webhook signature is not valid.");
            }

            try
            {
                using var document = JsonDocument.Parse(payload);
                var root = document.RootElement;

                if (!root.TryGetProperty("type", out var type)
                    || !PaidCheckoutEvents.Contains(type.GetString() ?? ""))
                {
                    return null; 
                }

                var session = ReadSession(root.GetProperty("data").GetProperty("object"));
                return session is { IsPaid: true} ? session : null;

            }
            catch (Exception ex) when (ex is JsonException or KeyNotFoundException or InvalidOperationException)
            {
                throw new InvalidWebhookException("The webhook body is not a valid event.");
            }
        }

        private bool IsSignatureValid(string payload, string? signatureHeader)
        {
            if (string.IsNullOrWhiteSpace(_settings.WebhookSecret)
                || string.IsNullOrWhiteSpace(signatureHeader))
            {
                return false;
            }

            long? timestamp = null;
            var signatures = new List<string>();
            foreach (var part in signatureHeader.Split(','))
            {
                var pair = part.Split('=', 2);
                if (pair.Length != 2)
                {
                    continue;
                }

                if (pair[0].Trim() == "t" && long.TryParse(pair[1], NumberStyles.None, CultureInfo.InvariantCulture, out var t))
                {
                    timestamp = t;
                }
                else if (pair[0].Trim() == "v1")
                {
                    signatures.Add(pair[1].Trim());
                }
            }

            if (timestamp is null || signatures.Count == 0)
            {
                return false;
            }

            var age = _timeProvider.GetUtcNow().ToUnixTimeSeconds() - timestamp.Value;
            if (Math.Abs(age) > SignatureToleranceSeconds)
            {
                return false;
            }

            var key = Encoding.UTF8.GetBytes(_settings.WebhookSecret);
            var signedPayload = Encoding.UTF8.GetBytes($"{timestamp.Value}.{payload}");
            var expected = Encoding.ASCII.GetBytes(Convert.ToHexStringLower(HMACSHA256.HashData(key, signedPayload)));

            // accepts only messages newer than 5 mins
            return signatures.Any(s => CryptographicOperations.FixedTimeEquals(expected, Encoding.ASCII.GetBytes(s)));
        }

        private HttpRequestMessage CreateRequest(HttpMethod method, string path)
        {
            var message = new HttpRequestMessage(method, $"{_settings.ApiBaseUrl.TrimEnd('/')}{path}");
            message.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _settings.SecretKey);
            message.Headers.Add("Stripe-Version", _settings.ApiVersion);
            return message;
        }

        private async Task<JsonDocument?> SendAsync(HttpRequestMessage message, CancellationToken ct)
        {
            if (string.IsNullOrWhiteSpace(_settings.SecretKey))
            {
                _logger.LogError("Stripe secret key is not configured.");
                throw new PaymentProviderException(UnavailableMessage);
            }

            try
            {
                using var response = await _httpClient.SendAsync(message, ct);
                var body = await response.Content.ReadAsStringAsync(ct);

                if (response.StatusCode == HttpStatusCode.NotFound)
                {
                    return null;
                }

                if (!response.IsSuccessStatusCode)
                {
                    _logger.LogWarning("Stripe returned {StatusCode}: {Body}", (int)response.StatusCode, body);
                    throw new PaymentProviderException(UnavailableMessage);
                }

                return JsonDocument.Parse(body);
            }
            catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or JsonException)
            {
                _logger.LogWarning(ex, "Stripe could not be reached.");
                throw new PaymentProviderException(UnavailableMessage);
            }
        }

        private static CheckoutSession? ReadSession(JsonElement session)
        {
            if (!session.TryGetProperty("metadata", out var metadata)
                || metadata.ValueKind != JsonValueKind.Object
                || !TryReadInt(metadata, "template_id", out var templateId)
                || !TryReadInt(metadata, "user_id", out var userId))
            {
                return null;
            }

            return new CheckoutSession(
                Id: session.GetProperty("id").GetString()!,
                ClientSecret: ReadString(session, "client_secret"),
                Status: ReadString(session, "status") ?? "open",
                IsPaid: ReadString(session, "payment_status") == "paid",
                AmountCents: session.TryGetProperty("amount_total", out var amount)
                    && amount.ValueKind == JsonValueKind.Number
                    ? amount.GetInt64()
                    : 0,
                TemplateId: templateId,
                UserId: userId);
        }

        private static string? ReadString(JsonElement element, string name) =>
            element.TryGetProperty(name, out var value) 
            && value.ValueKind == JsonValueKind.String ? value.GetString() : null;

        private static bool TryReadInt(JsonElement element, string name, out int value)
        {
            value = 0;
            return int.TryParse(ReadString(element, name), NumberStyles.None, CultureInfo.InvariantCulture, out value);
        }
    }
}
