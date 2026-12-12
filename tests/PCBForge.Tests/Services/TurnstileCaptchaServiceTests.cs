using System.Net;
using System.Text;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using PCBForge.backend.Services;
using PCBForge.backend.Utils;

namespace PCBForge.Tests.Services;

public class TurnstileCaptchaServiceTests
{
    private const string Secret = "test-secret";

    private sealed class StubHandler : HttpMessageHandler
    {
        private readonly Func<HttpRequestMessage, Task<HttpResponseMessage>> _respond;

        public StubHandler(Func<HttpRequestMessage, Task<HttpResponseMessage>> respond) => _respond = respond;

        public List<(HttpRequestMessage Request, Dictionary<string, string> Form)> Requests { get; } = [];

        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            var body = request.Content is null ? "" : await request.Content.ReadAsStringAsync(cancellationToken);
            var form = body.Split('&', StringSplitOptions.RemoveEmptyEntries)
                .Select(pair => pair.Split('=', 2))
                .ToDictionary(p => WebUtility.UrlDecode(p[0]), p => WebUtility.UrlDecode(p.Length > 1 ? p[1] : ""));
            Requests.Add((request, form));
            return await _respond(request);
        }
    }

    private static HttpResponseMessage Json(string json, HttpStatusCode status = HttpStatusCode.OK) =>
        new(status) { Content = new StringContent(json, Encoding.UTF8, "application/json") };

    private static (TurnstileCaptchaService Service, StubHandler Handler) Create(
        Func<HttpRequestMessage, Task<HttpResponseMessage>> respond, string secret = Secret)
    {
        var handler = new StubHandler(respond);
        var settings = Options.Create(new TurnstileSettings { SecretKey = secret });
        return (new TurnstileCaptchaService(new HttpClient(handler), settings, NullLogger<TurnstileCaptchaService>.Instance), handler);
    }

    private static (TurnstileCaptchaService Service, StubHandler Handler) Replying(string json, HttpStatusCode status = HttpStatusCode.OK) =>
        Create(_ => Task.FromResult(Json(json, status)));

    [Fact]
    public async Task Accepts_a_token_that_cloudflare_confirms()
    {
        var (service, _) = Replying("""{"success":true,"error-codes":[]}""");

        Assert.True(await service.VerifyAsync("token", "1.2.3.4"));
    }

    [Fact]
    public async Task Rejects_a_token_that_cloudflare_refuses()
    {
        var (service, _) = Replying("""{"success":false,"error-codes":["invalid-input-response"]}""");

        Assert.False(await service.VerifyAsync("token", "1.2.3.4"));
    }

    [Fact]
    public async Task Rejects_a_token_that_was_already_used()
    {
        var (service, _) = Replying("""{"success":false,"error-codes":["timeout-or-duplicate"]}""");

        Assert.False(await service.VerifyAsync("token", null));
    }

    [Fact]
    public async Task Sends_the_secret_the_token_and_the_visitor_ip_to_the_verify_url()
    {
        var (service, handler) = Replying("""{"success":true}""");

        await service.VerifyAsync("the-token", "203.0.113.7");

        var (request, form) = Assert.Single(handler.Requests);
        Assert.Equal(HttpMethod.Post, request.Method);
        Assert.Equal(new TurnstileSettings().VerifyUrl, request.RequestUri!.ToString());
        Assert.Equal("application/x-www-form-urlencoded", request.Content!.Headers.ContentType!.MediaType);
        Assert.Equal(Secret, form["secret"]);
        Assert.Equal("the-token", form["response"]);
        Assert.Equal("203.0.113.7", form["remoteip"]);
    }

    [Fact]
    public async Task Leaves_out_the_ip_when_it_is_unknown()
    {
        var (service, handler) = Replying("""{"success":true}""");

        await service.VerifyAsync("the-token", null);

        Assert.False(Assert.Single(handler.Requests).Form.ContainsKey("remoteip"));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public async Task Missing_token_is_rejected_without_calling_cloudflare(string? token)
    {
        var (service, handler) = Replying("""{"success":true}""");

        Assert.False(await service.VerifyAsync(token, "1.2.3.4"));
        Assert.Empty(handler.Requests);
    }

    [Fact]
    public async Task Oversized_token_is_rejected_without_calling_cloudflare()
    {
        var (service, handler) = Replying("""{"success":true}""");

        Assert.False(await service.VerifyAsync(new string('a', TurnstileCaptchaService.MaxTokenLength + 1), null));
        Assert.Empty(handler.Requests);
    }

    [Fact]
    public async Task Token_of_the_maximum_length_is_still_checked()
    {
        var (service, handler) = Replying("""{"success":true}""");

        Assert.True(await service.VerifyAsync(new string('a', TurnstileCaptchaService.MaxTokenLength), null));
        Assert.Single(handler.Requests);
    }

    [Fact]
    public async Task Missing_secret_key_fails_closed()
    {
        var (service, handler) = Create(_ => Task.FromResult(Json("""{"success":true}""")), secret: "");

        Assert.False(await service.VerifyAsync("token", null));
        Assert.Empty(handler.Requests);
    }

    [Theory]
    [InlineData(HttpStatusCode.InternalServerError)]
    [InlineData(HttpStatusCode.BadRequest)]
    [InlineData(HttpStatusCode.TooManyRequests)]
    public async Task Error_status_from_cloudflare_fails_closed(HttpStatusCode status)
    {
        var (service, _) = Replying("""{"success":true}""", status);

        Assert.False(await service.VerifyAsync("token", null));
    }

    [Theory]
    [InlineData("not json")]
    [InlineData("")]
    [InlineData("null")]
    [InlineData("""{"error-codes":[]}""")]
    public async Task Unreadable_answer_fails_closed(string body)
    {
        var (service, _) = Replying(body);

        Assert.False(await service.VerifyAsync("token", null));
    }

    [Fact]
    public async Task Network_error_fails_closed()
    {
        var (service, _) = Create(_ => throw new HttpRequestException("unreachable"));

        Assert.False(await service.VerifyAsync("token", null));
    }

    [Fact]
    public async Task Timeout_fails_closed()
    {
        var (service, _) = Create(_ => throw new TaskCanceledException("timeout"));

        Assert.False(await service.VerifyAsync("token", null));
    }
}
