using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Server.Kestrel.Core;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using PCBForge.backend.Models.DTOs;

namespace PCBForge.Tests.Api;

public class SecurityHeadersApiTests : IClassFixture<ApiFactory>
{
    private readonly ApiFactory _factory;

    public SecurityHeadersApiTests(ApiFactory factory) => _factory = factory;

    private static void AssertApiHeaders(HttpResponseMessage response)
    {
        Assert.Equal("DENY", Assert.Single(response.Headers.GetValues("X-Frame-Options")));
        Assert.Equal("no-referrer", Assert.Single(response.Headers.GetValues("Referrer-Policy")));
        Assert.Equal("nosniff", Assert.Single(response.Headers.GetValues("X-Content-Type-Options")));
    }

    [Theory]
    [MemberData(nameof(XssApiTests.ApiUrls), MemberType = typeof(XssApiTests))]
    public async Task Every_api_response_forbids_framing_and_leaking_the_address(string url)
    {
        var response = await _factory.NewClient().GetAsync(url);

        AssertApiHeaders(response);
    }

    [Fact]
    public async Task Rejected_requests_keep_the_headers()
    {
        var response = await _factory.NewClientWithoutCsrf().PostAsJsonAsync("/api/auth/login", new LoginDto("a@test.local", "Wrong1!x"));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        AssertApiHeaders(response);
    }

    [Fact]
    public async Task Paths_outside_the_api_do_not_get_the_api_headers()
    {
        var response = await _factory.NewClient().GetAsync("/not-api");

        Assert.False(response.Headers.Contains("X-Frame-Options"));
        Assert.False(response.Headers.Contains("Referrer-Policy"));
    }

    [Fact]
    public void Kestrel_does_not_announce_itself()
    {
        var options = _factory.Services.GetRequiredService<IOptions<KestrelServerOptions>>().Value;

        Assert.False(options.AddServerHeader);
    }
}
