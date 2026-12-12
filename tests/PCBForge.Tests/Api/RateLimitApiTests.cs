using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using PCBForge.backend.Models.DTOs;

namespace PCBForge.Tests.Api;

public class RateLimitApiTests : IClassFixture<RateLimitedApiFactory>
{
    private readonly RateLimitedApiFactory _factory;

    public RateLimitApiTests(RateLimitedApiFactory factory) => _factory = factory;

    private static string NewIp() => $"10.{Random.Shared.Next(1, 255)}.{Random.Shared.Next(1, 255)}.{Random.Shared.Next(1, 255)}";

    private HttpClient ClientFrom(string ip)
    {
        var client = _factory.NewClient();
        client.DefaultRequestHeaders.Add(TestClientIpStartupFilter.HeaderName, ip);
        return client;
    }

    private static Task<HttpResponseMessage> Login(HttpClient client, string email, string password = "Wrong1!x") =>
        client.PostAsJsonAsync("/api/auth/login", new LoginDto(email, password));

    private async Task<HttpClient> SignedInUser(string requestIp)
    {
        var client = ClientFrom(NewIp());
        var email = $"{Guid.NewGuid():N}@test.local";
        (await client.PostAsJsonAsync("/api/auth/register", new RegisterDto("Test", "User", email, Api.Password) { CaptchaToken = FakeCaptchaService.ValidToken })).EnsureSuccessStatusCode();
        (await Login(client, email, Api.Password)).EnsureSuccessStatusCode();
        client.DefaultRequestHeaders.Remove(TestClientIpStartupFilter.HeaderName);
        client.DefaultRequestHeaders.Add(TestClientIpStartupFilter.HeaderName, requestIp);
        return client;
    }

    private static async Task AssertRateLimited(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.TooManyRequests, response.StatusCode);
        var retryAfter = int.Parse(Assert.Single(response.Headers.GetValues("Retry-After")));
        Assert.InRange(retryAfter, 1, 60);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("rate_limited", body.GetProperty("code").GetString());
        Assert.Contains("Try again in", body.GetProperty("message").GetString());
        Assert.Equal(retryAfter, body.GetProperty("retryAfterSeconds").GetInt32());
    }

    [Fact]
    public async Task Login_is_blocked_after_the_limit_from_the_same_ip()
    {
        var client = ClientFrom(NewIp());

        for (var i = 0; i < RateLimitedApiFactory.AuthLimit; i++)
        {
            Assert.Equal(HttpStatusCode.Unauthorized, (await Login(client, "victim@test.local")).StatusCode);
        }

        await AssertRateLimited(await Login(client, "victim@test.local"));
    }

    [Fact]
    public async Task Blocked_ip_cannot_log_in_even_with_the_right_password()
    {
        var setup = ClientFrom(NewIp());
        var email = $"{Guid.NewGuid():N}@test.local";
        await setup.PostAsJsonAsync("/api/auth/register", new RegisterDto("Test", "User", email, Api.Password) { CaptchaToken = FakeCaptchaService.ValidToken });
        var attacker = ClientFrom(NewIp());
        for (var i = 0; i < RateLimitedApiFactory.AuthLimit; i++) await Login(attacker, email);

        var response = await Login(attacker, email, Api.Password);

        Assert.Equal(HttpStatusCode.TooManyRequests, response.StatusCode);
        Assert.False(response.Headers.Contains("Set-Cookie"));
    }

    [Fact]
    public async Task Another_ip_is_not_affected_by_a_blocked_one()
    {
        var blocked = ClientFrom(NewIp());
        for (var i = 0; i <= RateLimitedApiFactory.AuthLimit; i++) await Login(blocked, "someone@test.local");

        var response = await Login(ClientFrom(NewIp()), "someone@test.local");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Register_and_login_share_the_same_limit()
    {
        var client = ClientFrom(NewIp());
        for (var i = 0; i < RateLimitedApiFactory.AuthLimit; i++) await Login(client, "someone@test.local");

        var response = await client.PostAsJsonAsync("/api/auth/register", new RegisterDto("Spam", "Bot", $"{Guid.NewGuid():N}@test.local", Api.Password) { CaptchaToken = FakeCaptchaService.ValidToken });

        await AssertRateLimited(response);
    }

    [Fact]
    public async Task Behind_the_reverse_proxy_each_real_client_has_its_own_limit()
    {
        var viaProxy = ClientFrom("127.0.0.1");
        var first = new HttpRequestMessage(HttpMethod.Post, "/api/auth/login") { Content = JsonContent.Create(new LoginDto("a@test.local", "Wrong1!x")) };

        for (var i = 0; i <= RateLimitedApiFactory.AuthLimit; i++)
        {
            var request = new HttpRequestMessage(HttpMethod.Post, "/api/auth/login") { Content = JsonContent.Create(new LoginDto("a@test.local", "Wrong1!x")) };
            request.Headers.Add("X-Forwarded-For", "203.0.113.10");
            await viaProxy.SendAsync(request);
        }
        first.Headers.Add("X-Forwarded-For", "203.0.113.20");

        Assert.Equal(HttpStatusCode.Unauthorized, (await viaProxy.SendAsync(first)).StatusCode);
    }

    [Fact]
    public async Task Faking_the_forwarded_header_without_a_trusted_proxy_does_not_bypass_the_limit()
    {
        var attacker = ClientFrom(NewIp());

        HttpResponseMessage? last = null;
        for (var i = 0; i <= RateLimitedApiFactory.AuthLimit; i++)
        {
            var request = new HttpRequestMessage(HttpMethod.Post, "/api/auth/login") { Content = JsonContent.Create(new LoginDto("a@test.local", "Wrong1!x")) };
            request.Headers.Add("X-Forwarded-For", $"198.51.100.{i + 1}");
            last = await attacker.SendAsync(request);
        }

        Assert.Equal(HttpStatusCode.TooManyRequests, last!.StatusCode);
    }

    [Fact]
    public async Task Anonymous_visitor_is_limited_on_all_api_reads()
    {
        var client = ClientFrom(NewIp());

        for (var i = 0; i < RateLimitedApiFactory.GlobalLimit; i++)
        {
            Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/templates/latest")).StatusCode);
        }

        await AssertRateLimited(await client.GetAsync("/api/components"));
    }

    [Fact]
    public async Task Logged_in_users_on_the_same_network_have_separate_limits()
    {
        var sharedIp = NewIp();
        var heavy = await SignedInUser(sharedIp);
        var neighbour = await SignedInUser(sharedIp);

        for (var i = 0; i <= RateLimitedApiFactory.GlobalLimit; i++) await heavy.GetAsync("/api/templates");

        Assert.Equal(HttpStatusCode.TooManyRequests, (await heavy.GetAsync("/api/templates")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await neighbour.GetAsync("/api/templates")).StatusCode);
    }

    [Fact]
    public async Task Changes_are_limited_separately_from_reads()
    {
        var client = await SignedInUser(NewIp());

        for (var i = 0; i < RateLimitedApiFactory.WriteLimit; i++)
        {
            Assert.Equal(HttpStatusCode.Created, (await client.PostAsJsonAsync("/api/templates/create", Api.NewTemplate($"Board {i}"))).StatusCode);
        }

        await AssertRateLimited(await client.PostAsJsonAsync("/api/templates/create", Api.NewTemplate("One too many")));
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/templates")).StatusCode);
    }

    [Fact]
    public async Task Image_uploads_have_their_own_stricter_limit()
    {
        var client = await SignedInUser(NewIp());

        async Task<HttpResponseMessage> Upload()
        {
            var form = new MultipartFormDataContent();
            var file = new ByteArrayContent([1, 2, 3]);
            file.Headers.ContentType = new MediaTypeHeaderValue("image/png");
            form.Add(file, "file", "a.png");
            form.Add(new StringContent("0"), "x");
            form.Add(new StringContent("0"), "y");
            form.Add(new StringContent("10"), "size");
            return await client.PutAsync("/api/users/me/avatar", form);
        }

        for (var i = 0; i < RateLimitedApiFactory.UploadLimit; i++)
        {
            Assert.Equal(HttpStatusCode.BadRequest, (await Upload()).StatusCode);
        }

        await AssertRateLimited(await Upload());
    }

    [Fact]
    public async Task Rate_limited_response_still_has_the_security_headers()
    {
        var client = ClientFrom(NewIp());
        for (var i = 0; i < RateLimitedApiFactory.AuthLimit; i++) await Login(client, "x@test.local");

        var response = await Login(client, "x@test.local");

        Assert.Equal(HttpStatusCode.TooManyRequests, response.StatusCode);
        Assert.Equal("nosniff", Assert.Single(response.Headers.GetValues("X-Content-Type-Options")));
        Assert.Contains("default-src 'none'", Assert.Single(response.Headers.GetValues("Content-Security-Policy")));
    }

    [Fact]
    public async Task Paths_outside_the_api_are_not_limited()
    {
        var client = ClientFrom(NewIp());

        for (var i = 0; i <= RateLimitedApiFactory.GlobalLimit; i++)
        {
            Assert.NotEqual(HttpStatusCode.TooManyRequests, (await client.GetAsync("/not-api")).StatusCode);
        }
    }
}
