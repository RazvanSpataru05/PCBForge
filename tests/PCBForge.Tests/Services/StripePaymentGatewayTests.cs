using System.Net;
using System.Security.Cryptography;
using System.Text;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using PCBForge.backend.Exceptions;
using PCBForge.backend.Services;
using PCBForge.backend.Utils;

namespace PCBForge.Tests.Services;

public class StripePaymentGatewayTests
{
    private const string SecretKey = "sk_test_unit";
    private const string WebhookSecret = "whsec_unit_test";
    private static readonly DateTimeOffset Now = new(2026, 12, 12, 12, 0, 0, TimeSpan.Zero);

    private sealed class FixedTime(DateTimeOffset now) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => now;
    }

    private sealed class StubHandler(Func<HttpRequestMessage, HttpResponseMessage> respond) : HttpMessageHandler
    {
        public List<(HttpRequestMessage Request, Dictionary<string, string> Form)> Requests { get; } = [];

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            var body = request.Content is null ? "" : await request.Content.ReadAsStringAsync(cancellationToken);
            var form = body.Split('&', StringSplitOptions.RemoveEmptyEntries)
                .Select(pair => pair.Split('=', 2))
                .ToDictionary(p => WebUtility.UrlDecode(p[0]), p => WebUtility.UrlDecode(p[1]));
            Requests.Add((request, form));
            return respond(request);
        }
    }

    private const string SessionJson = """
        {"id":"cs_test_1","object":"checkout.session","client_secret":"cs_test_1_secret_x","status":"open",
         "payment_status":"unpaid","amount_total":1250,"currency":"eur",
         "metadata":{"template_id":"10","user_id":"2"}}
        """;

    private static HttpResponseMessage Json(string json, HttpStatusCode status = HttpStatusCode.OK) =>
        new(status) { Content = new StringContent(json, Encoding.UTF8, "application/json") };

    private static (StripePaymentGateway Gateway, StubHandler Handler) Create(
        Func<HttpRequestMessage, HttpResponseMessage>? respond = null, string secretKey = SecretKey,
        string webhookSecret = WebhookSecret, DateTimeOffset? now = null)
    {
        var handler = new StubHandler(respond ?? (_ => Json(SessionJson)));
        var settings = Options.Create(new StripeSettings
        {
            SecretKey = secretKey,
            WebhookSecret = webhookSecret,
            SiteUrl = "https://pcbforge.test/",
        });
        var gateway = new StripePaymentGateway(new HttpClient(handler), settings, new FixedTime(now ?? Now),
            NullLogger<StripePaymentGateway>.Instance);
        return (gateway, handler);
    }

    private static string Sign(string payload, long timestamp, string secret = WebhookSecret)
    {
        var hash = HMACSHA256.HashData(Encoding.UTF8.GetBytes(secret), Encoding.UTF8.GetBytes($"{timestamp}.{payload}"));
        return Convert.ToHexStringLower(hash);
    }

    private static string Event(string type = "checkout.session.completed", string paymentStatus = "paid") => """
        {"id":"evt_1","type":"TYPE","data":{"object":{"id":"cs_test_9","status":"complete",
         "payment_status":"STATUS","amount_total":499,"metadata":{"template_id":"10","user_id":"2"}}}}
        """.Replace("TYPE", type).Replace("STATUS", paymentStatus);

    [Fact]
    public async Task Checkout_session_is_created_embedded_in_eur_with_our_ids_in_the_metadata()
    {
        var (gateway, handler) = Create();

        await gateway.CreateCheckoutSessionAsync(new CheckoutRequest(10, 2, "Sensor board", 1250));

        var (request, form) = Assert.Single(handler.Requests);
        Assert.Equal(HttpMethod.Post, request.Method);
        Assert.Equal("https://api.stripe.com/v1/checkout/sessions", request.RequestUri!.ToString());
        Assert.Equal("payment", form["mode"]);
        Assert.Equal("embedded_page", form["ui_mode"]);
        Assert.Equal("eur", form["line_items[0][price_data][currency]"]);
        Assert.Equal("1250", form["line_items[0][price_data][unit_amount]"]);
        Assert.Equal("Sensor board", form["line_items[0][price_data][product_data][name]"]);
        Assert.Equal("1", form["line_items[0][quantity]"]);
        Assert.Equal("10", form["metadata[template_id]"]);
        Assert.Equal("2", form["metadata[user_id]"]);
        Assert.Equal("https://pcbforge.test/checkout/complete?session_id={CHECKOUT_SESSION_ID}", form["return_url"]);
    }

    [Fact]
    public async Task Requests_are_authenticated_with_the_secret_key_and_pinned_to_an_api_version()
    {
        var (gateway, handler) = Create();

        await gateway.CreateCheckoutSessionAsync(new CheckoutRequest(10, 2, "Sensor board", 1250));

        var request = Assert.Single(handler.Requests).Request;
        Assert.Equal("Bearer", request.Headers.Authorization!.Scheme);
        Assert.Equal(SecretKey, request.Headers.Authorization.Parameter);
        Assert.Equal(new StripeSettings().ApiVersion, Assert.Single(request.Headers.GetValues("Stripe-Version")));
    }

    [Fact]
    public async Task Created_session_is_read_back()
    {
        var (gateway, _) = Create();

        var session = await gateway.CreateCheckoutSessionAsync(new CheckoutRequest(10, 2, "Sensor board", 1250));

        Assert.Equal(new CheckoutSession("cs_test_1", "cs_test_1_secret_x", "open", false, 1250, 10, 2), session);
    }

    [Fact]
    public async Task Missing_secret_key_fails_without_calling_stripe()
    {
        var (gateway, handler) = Create(secretKey: "");

        await Assert.ThrowsAsync<PaymentProviderException>(() => gateway.CreateCheckoutSessionAsync(new CheckoutRequest(10, 2, "B", 100)));
        Assert.Empty(handler.Requests);
    }

    [Theory]
    [InlineData(HttpStatusCode.BadRequest)]
    [InlineData(HttpStatusCode.Unauthorized)]
    [InlineData(HttpStatusCode.TooManyRequests)]
    [InlineData(HttpStatusCode.InternalServerError)]
    public async Task Stripe_errors_become_a_provider_error(HttpStatusCode status)
    {
        var (gateway, _) = Create(_ => Json("""{"error":{"message":"No such thing"}}""", status));

        await Assert.ThrowsAsync<PaymentProviderException>(() => gateway.CreateCheckoutSessionAsync(new CheckoutRequest(10, 2, "B", 100)));
    }

    [Fact]
    public async Task Network_failure_becomes_a_provider_error()
    {
        var (gateway, _) = Create(_ => throw new HttpRequestException("offline"));

        await Assert.ThrowsAsync<PaymentProviderException>(() => gateway.CreateCheckoutSessionAsync(new CheckoutRequest(10, 2, "B", 100)));
    }

    [Fact]
    public async Task Reading_a_session_escapes_its_id_in_the_url()
    {
        var (gateway, handler) = Create();

        await gateway.GetCheckoutSessionAsync("cs_test_1");

        var request = Assert.Single(handler.Requests).Request;
        Assert.Equal(HttpMethod.Get, request.Method);
        Assert.Equal("https://api.stripe.com/v1/checkout/sessions/cs_test_1", request.RequestUri!.ToString());
    }

    [Fact]
    public async Task Unknown_session_is_null()
    {
        var (gateway, _) = Create(_ => Json("""{"error":{}}""", HttpStatusCode.NotFound));

        Assert.Null(await gateway.GetCheckoutSessionAsync("cs_test_missing"));
    }

    [Fact]
    public async Task Session_that_was_not_created_by_us_is_ignored()
    {
        var (gateway, _) = Create(_ => Json("""{"id":"cs_test_2","status":"complete","payment_status":"paid","metadata":{}}"""));

        Assert.Null(await gateway.GetCheckoutSessionAsync("cs_test_2"));
    }

    [Fact]
    public void Correctly_signed_paid_checkout_event_is_read()
    {
        var (gateway, _) = Create();
        var payload = Event();
        var t = Now.ToUnixTimeSeconds();

        var session = gateway.ReadPaidCheckoutEvent(payload, $"t={t},v1={Sign(payload, t)}");

        Assert.Equal(new CheckoutSession("cs_test_9", null, "complete", true, 499, 10, 2), session);
    }

    [Fact]
    public void Delayed_payment_success_event_is_read_too()
    {
        var (gateway, _) = Create();
        var payload = Event("checkout.session.async_payment_succeeded");
        var t = Now.ToUnixTimeSeconds();

        Assert.NotNull(gateway.ReadPaidCheckoutEvent(payload, $"t={t},v1={Sign(payload, t)}"));
    }

    [Theory]
    [InlineData("checkout.session.expired", "unpaid")]
    [InlineData("checkout.session.completed", "unpaid")]
    [InlineData("payment_intent.succeeded", "paid")]
    public void Events_that_do_not_mean_paid_are_ignored(string type, string paymentStatus)
    {
        var (gateway, _) = Create();
        var payload = Event(type, paymentStatus);
        var t = Now.ToUnixTimeSeconds();

        Assert.Null(gateway.ReadPaidCheckoutEvent(payload, $"t={t},v1={Sign(payload, t)}"));
    }

    [Fact]
    public void Header_with_several_signatures_is_accepted_if_one_matches()
    {
        var (gateway, _) = Create();
        var payload = Event();
        var t = Now.ToUnixTimeSeconds();

        Assert.NotNull(gateway.ReadPaidCheckoutEvent(payload, $"t={t},v1={new string('0', 64)},v1={Sign(payload, t)},v0=abc"));
    }

    public static TheoryData<string> ForgedHeaders()
    {
        var payload = Event();
        var t = Now.ToUnixTimeSeconds();
        return new TheoryData<string>
        {
            $"t={t},v1={Sign(payload, t, "whsec_someone_else")}",
            $"t={t},v1={Sign(payload.Replace("499", "1"), t)}",
            $"t={t - 301},v1={Sign(payload, t - 301)}",
            $"t={t + 301},v1={Sign(payload, t + 301)}",
            $"v1={Sign(payload, t)}",
            $"t={t}",
            $"t=abc,v1={Sign(payload, t)}",
            $"t={t},v0={Sign(payload, t)}",
            "",
        };
    }

    [Theory]
    [MemberData(nameof(ForgedHeaders))]
    public void Forged_old_or_malformed_signatures_are_rejected(string header)
    {
        var (gateway, _) = Create();

        Assert.Throws<InvalidWebhookException>(() => gateway.ReadPaidCheckoutEvent(Event(), header));
    }

    [Fact]
    public void Missing_signature_header_is_rejected()
    {
        var (gateway, _) = Create();

        Assert.Throws<InvalidWebhookException>(() => gateway.ReadPaidCheckoutEvent(Event(), null));
    }

    [Fact]
    public void Webhook_secret_that_is_not_configured_rejects_everything()
    {
        var (gateway, _) = Create(webhookSecret: "");
        var payload = Event();
        var t = Now.ToUnixTimeSeconds();

        Assert.Throws<InvalidWebhookException>(() => gateway.ReadPaidCheckoutEvent(payload, $"t={t},v1={Sign(payload, t, "")}"));
    }

    [Fact]
    public void Signature_within_five_minutes_is_accepted()
    {
        var (gateway, _) = Create();
        var payload = Event();
        var t = Now.ToUnixTimeSeconds() - 299;

        Assert.NotNull(gateway.ReadPaidCheckoutEvent(payload, $"t={t},v1={Sign(payload, t)}"));
    }

    [Fact]
    public void Correctly_signed_body_that_is_not_an_event_is_rejected()
    {
        var (gateway, _) = Create();
        const string payload = "{\"type\":\"checkout.session.completed\"}";
        var t = Now.ToUnixTimeSeconds();

        Assert.Throws<InvalidWebhookException>(() => gateway.ReadPaidCheckoutEvent(payload, $"t={t},v1={Sign(payload, t)}"));
    }
}
