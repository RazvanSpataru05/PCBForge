using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.Mvc.Testing.Handlers;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using PCBForge.backend.Data;
using PCBForge.backend.Models.DTOs;
using PCBForge.backend.Exceptions;
using PCBForge.backend.Services;
using PCBForge.Tests.Helpers;

namespace PCBForge.Tests.Api;

public class ApiFactory : WebApplicationFactory<Program>
{
    private readonly SqliteConnection _connection = TestDatabase.Open();
    public FakeCaptchaService Captcha { get; } = new();

    public FakePaymentGateway Payments { get; } = new();

    private readonly string _contentRoot = Path.Combine(Path.GetTempPath(), "pcbforge-api-tests", Guid.NewGuid().ToString("N"));

    public string LogDirectory => Path.Combine(_contentRoot, "logs");

    public string ReadLog()
    {
        if (!Directory.Exists(LogDirectory)) return "";
        return string.Concat(Directory.GetFiles(LogDirectory).Select(file =>
        {
            using var stream = new FileStream(file, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete);
            using var reader = new StreamReader(stream);
            return reader.ReadToEnd();
        }));
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");
        builder.UseSetting("ConnectionStrings:DefaultConnection", "Host=unused");
        foreach (var (rule, limit) in RateLimits())
        {
            builder.UseSetting($"RateLimiting:{rule}:PermitLimit", limit.ToString());
            builder.UseSetting($"RateLimiting:{rule}:WindowSeconds", "60");
        }
        Directory.CreateDirectory(_contentRoot);
        builder.ConfigureServices(services =>
        {
            services.RemoveAll<DbContextOptions<AppDbContext>>();
            services.RemoveAll<IDbContextOptionsConfiguration<AppDbContext>>();
            services.AddDbContext<AppDbContext>(options => TestDatabase.Configure(options, _connection));
            services.AddSingleton<IStartupFilter, TestClientIpStartupFilter>();
            services.RemoveAll<ICaptchaService>();
            services.AddSingleton(Captcha);
            services.AddSingleton<ICaptchaService>(Captcha);
            services.RemoveAll<IPaymentGateway>();
            services.AddSingleton(Payments);
            services.AddSingleton<IPaymentGateway>(Payments);
        });
        builder.UseContentRoot(_contentRoot);
    }

    protected virtual IEnumerable<(string Rule, int Limit)> RateLimits() =>
    [
        ("Auth", 100_000),
        ("Uploads", 100_000),
        ("Writes", 100_000),
        ("Global", 100_000),
    ];

    public void EnsureDatabase()
    {
        using var scope = Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        if (db.Database.EnsureCreated())
        {
            Seed.Role(db, "user");
            Seed.Role(db, "admin");
        }
    }

    public T WithDb<T>(Func<AppDbContext, T> action)
    {
        using var scope = Services.CreateScope();
        return action(scope.ServiceProvider.GetRequiredService<AppDbContext>());
    }

    public HttpClient NewClient()
    {
        EnsureDatabase();
        return CreateDefaultClient(new Uri("https://localhost"), new CsrfHandler(), new CookieContainerHandler());
    }

    public HttpClient NewClientWithoutCsrf()
    {
        EnsureDatabase();
        return CreateDefaultClient(new Uri("https://localhost"), new CookieContainerHandler());
    }

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        if (!disposing) return;
        _connection.Dispose();
        try { Directory.Delete(_contentRoot, true); } catch (IOException) { }
    }
}

public sealed class RateLimitedApiFactory : ApiFactory
{
    public const int AuthLimit = 3;
    public const int UploadLimit = 2;
    public const int WriteLimit = 5;
    public const int GlobalLimit = 30;

    protected override IEnumerable<(string Rule, int Limit)> RateLimits() =>
    [
        ("Auth", AuthLimit),
        ("Uploads", UploadLimit),
        ("Writes", WriteLimit),
        ("Global", GlobalLimit),
    ];
}

public sealed class FakeCaptchaService : ICaptchaService
{
    public const string ValidToken = "test-captcha-pass";

    private readonly System.Collections.Concurrent.ConcurrentQueue<(string? Token, string? RemoteIp)> _calls = new();

    public IReadOnlyCollection<(string? Token, string? RemoteIp)> Calls => _calls;

    public Task<bool> VerifyAsync(string? token, string? remoteIp, CancellationToken cancellationToken = default)
    {
        _calls.Enqueue((token, remoteIp));
        return Task.FromResult(token == ValidToken);
    }
}

public sealed class FakePaymentGateway : IPaymentGateway
{
    public const string ValidSignature = "test-signature";

    private readonly System.Collections.Concurrent.ConcurrentDictionary<string, CheckoutSession> _sessions = new();
    private readonly System.Collections.Concurrent.ConcurrentDictionary<int, string> _lastByTemplate = new();
    private int _counter;

    public System.Collections.Concurrent.ConcurrentQueue<CheckoutRequest> Requests { get; } = new();

    public Task<CheckoutSession> CreateCheckoutSessionAsync(CheckoutRequest request, CancellationToken cancellationToken = default)
    {
        Requests.Enqueue(request);
        var id = $"cs_test_{Interlocked.Increment(ref _counter)}_{Guid.NewGuid():N}";
        var session = new CheckoutSession(id, $"{id}_secret", "open", false, request.AmountCents, request.TemplateId, request.UserId);
        _sessions[id] = session;
        _lastByTemplate[request.TemplateId] = id;
        return Task.FromResult(session);
    }

    public Task<CheckoutSession?> GetCheckoutSessionAsync(string sessionId, CancellationToken cancellationToken = default) =>
        Task.FromResult(_sessions.TryGetValue(sessionId, out var session) ? session : null);

    public CheckoutSession? ReadPaidCheckoutEvent(string payload, string? signatureHeader)
    {
        if (signatureHeader != ValidSignature)
        {
            throw new InvalidWebhookException("The webhook signature is not valid.");
        }

        return _sessions.TryGetValue(payload, out var session) && session.IsPaid ? session : null;
    }

    public string LastSessionId(int templateId) => _lastByTemplate[templateId];

    public void Pay(string sessionId) =>
        _sessions[sessionId] = _sessions[sessionId] with { Status = "complete", IsPaid = true };

    public void Expire(string sessionId) =>
        _sessions[sessionId] = _sessions[sessionId] with { Status = "expired" };
}

public sealed class TestClientIpStartupFilter : IStartupFilter
{
    public const string HeaderName = "X-Test-Client-Ip";
    public const string DefaultIp = "10.0.0.1";

    public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next) => app =>
    {
        app.Use(async (context, nextMiddleware) =>
        {
            var ip = context.Request.Headers[HeaderName].FirstOrDefault() ?? DefaultIp;
            context.Connection.RemoteIpAddress = IPAddress.Parse(ip);
            await nextMiddleware();
        });
        next(app);
    };
}

public sealed class CsrfHandler : DelegatingHandler
{
    public const string HeaderName = "X-XSRF-TOKEN";
    private static readonly HashSet<HttpMethod> SafeMethods = [HttpMethod.Get, HttpMethod.Head, HttpMethod.Options];

    protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        if (!SafeMethods.Contains(request.Method) && !request.Headers.Contains(HeaderName))
        {
            var tokenRequest = new HttpRequestMessage(HttpMethod.Get, new Uri(request.RequestUri!, "/api/auth/csrf"));
            if (request.Headers.TryGetValues(TestClientIpStartupFilter.HeaderName, out var ip))
            {
                tokenRequest.Headers.Add(TestClientIpStartupFilter.HeaderName, ip);
            }
            using var tokenResponse = await base.SendAsync(tokenRequest, cancellationToken);
            tokenResponse.EnsureSuccessStatusCode();
            var body = await tokenResponse.Content.ReadFromJsonAsync<CsrfTokenResponse>(cancellationToken);
            request.Headers.Add(HeaderName, body!.Token);
        }
        return await base.SendAsync(request, cancellationToken);
    }

    private sealed record CsrfTokenResponse(string Token);
}

public static class Api
{
    public const string Password = "Secret1!x";

    public static async Task<(HttpClient Client, string Email)> SignedInUser(ApiFactory factory, string role = "user")
    {
        var client = factory.NewClient();
        var email = $"{Guid.NewGuid():N}@test.local";
        var register = await client.PostAsJsonAsync("/api/auth/register", new RegisterDto("Test", "User", email, Password) { CaptchaToken = FakeCaptchaService.ValidToken });
        register.EnsureSuccessStatusCode();

        if (role != "user")
        {
            factory.WithDb(db =>
            {
                var user = db.Users.Single(u => u.Email == email);
                user.RoleId = Seed.Role(db, role).Id;
                return db.SaveChanges();
            });
        }

        var login = await client.PostAsJsonAsync("/api/auth/login", new LoginDto(email, Password));
        login.EnsureSuccessStatusCode();
        return (client, email);
    }

    public static object NewTemplate(string name, int rotation = 0) => new
    {
        name,
        description = "Created by a test",
        board = new { width = 60, height = 40, layers = 2 },
        placedComponents = Array.Empty<object>(),
        traces = Array.Empty<object>(),
        vias = new[] { new { id = "v1", x = 5, y = 5, from = "top", to = "bottom", diameter = 0.6, drill = 0.3 } },
        texts = new[] { new { id = "x1", content = "V1", x = 2, y = 2, rotation, size = 1, side = "top" } },
    };

    public static async Task<int> CreateTemplate(HttpClient client, string? name = null)
    {
        var response = await client.PostAsJsonAsync("/api/templates/create", NewTemplate(name ?? $"Board {Guid.NewGuid():N}"[..16]));
        response.EnsureSuccessStatusCode();
        return await response.Content.ReadFromJsonAsync<int>();
    }
}
