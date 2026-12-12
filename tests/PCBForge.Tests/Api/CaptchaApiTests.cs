using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using PCBForge.backend.Models.DTOs;

namespace PCBForge.Tests.Api;

public class CaptchaApiTests : IClassFixture<ApiFactory>
{
    private readonly ApiFactory _factory;

    public CaptchaApiTests(ApiFactory factory) => _factory = factory;

    private static RegisterDto NewUser(string email, string? captchaToken) =>
        new("Test", "User", email, Api.Password) { CaptchaToken = captchaToken };

    private bool UserExists(string email)
    {
        _factory.EnsureDatabase();
        return _factory.WithDb(db => db.Users.Any(u => u.Email == email));
    }

    private static async Task AssertCaptchaRejected(HttpResponseMessage response)
    {
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("captcha_failed", body.GetProperty("code").GetString());
        Assert.False(string.IsNullOrWhiteSpace(body.GetProperty("message").GetString()));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("forged-token")]
    public async Task Register_without_a_valid_captcha_is_refused_and_creates_no_account(string? token)
    {
        var email = $"{Guid.NewGuid():N}@test.local";

        var response = await _factory.NewClient().PostAsJsonAsync("/api/auth/register", NewUser(email, token));

        await AssertCaptchaRejected(response);
        Assert.False(UserExists(email));
    }

    [Fact]
    public async Task Register_with_a_valid_captcha_creates_the_account()
    {
        var email = $"{Guid.NewGuid():N}@test.local";

        var response = await _factory.NewClient().PostAsJsonAsync("/api/auth/register", NewUser(email, FakeCaptchaService.ValidToken));

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        Assert.True(UserExists(email));
    }

    [Fact]
    public async Task The_visitor_ip_and_token_are_passed_to_the_check()
    {
        var client = _factory.NewClient();
        client.DefaultRequestHeaders.Add(TestClientIpStartupFilter.HeaderName, "198.51.100.42");
        var email = $"{Guid.NewGuid():N}@test.local";

        await client.PostAsJsonAsync("/api/auth/register", NewUser(email, "token-for-ip-check"));

        Assert.Contains(_factory.Captcha.Calls, c => c.Token == "token-for-ip-check" && c.RemoteIp == "198.51.100.42");
    }

    [Fact]
    public async Task Captcha_is_checked_before_looking_at_the_email()
    {
        var (_, existing) = await Api.SignedInUser(_factory);

        var response = await _factory.NewClient().PostAsJsonAsync("/api/auth/register", NewUser(existing, "forged-token"));

        await AssertCaptchaRejected(response);
    }

    [Fact]
    public async Task Invalid_fields_are_reported_before_the_captcha_is_spent()
    {
        var response = await _factory.NewClient().PostAsJsonAsync("/api/auth/register",
            new RegisterDto("A", "User", $"{Guid.NewGuid():N}@test.local", Api.Password) { CaptchaToken = "token-for-invalid-fields" });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.DoesNotContain(_factory.Captcha.Calls, c => c.Token == "token-for-invalid-fields");
    }

    [Fact]
    public async Task Login_does_not_need_a_captcha()
    {
        var (_, email) = await Api.SignedInUser(_factory);

        var response = await _factory.NewClient().PostAsJsonAsync("/api/auth/login", new LoginDto(email, Api.Password));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Captcha_rejection_is_not_mistaken_for_a_csrf_error()
    {
        var response = await _factory.NewClient().PostAsJsonAsync("/api/auth/register", NewUser($"{Guid.NewGuid():N}@test.local", null));

        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.NotEqual("csrf_token_invalid", body.GetProperty("code").GetString());
    }
}
