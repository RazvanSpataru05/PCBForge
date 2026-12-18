using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.HttpOverrides;
using PCBForge.backend.Data;
using PCBForge.backend.Repositories;
using PCBForge.backend.Services;
using PCBForge.backend.Filters;
using PCBForge.backend.Utils;
using Serilog;
using Serilog.Events;
using System.Security.Claims;

var builder = WebApplication.CreateBuilder(args);

builder.Host.UseSerilog((context, services, configuration) =>
{
    var environment = services.GetRequiredService<IHostEnvironment>();
    var settings = services.GetRequiredService<IConfiguration>();
    var logDirectory = Path.Combine(environment.ContentRootPath, settings["Logs:Directory"] ?? "logs");

    configuration
        .MinimumLevel.Information()
        .MinimumLevel.Override("Microsoft.AspNetCore", LogEventLevel.Warning)
        .MinimumLevel.Override("Microsoft.EntityFrameworkCore", LogEventLevel.Warning)
        .MinimumLevel.Override("System.Net.Http.HttpClient", LogEventLevel.Warning)
        .Enrich.FromLogContext()
        .WriteTo.Console()
        .WriteTo.File(
            Path.Combine(logDirectory, "pcbforge-.log"),
            rollingInterval: RollingInterval.Day,
            retainedFileCountLimit: 30,
            outputTemplate: "{Timestamp:yyyy-MM-dd HH:mm:ss.fff zzz} [{Level:u3}] {SourceContext}: {Message:lj}{NewLine}{Exception}");
}, preserveStaticLogger: true);

builder.WebHost.ConfigureKestrel(options =>
{
    options.Limits.MaxRequestBodySize = ImageService.MaxRequestSize;
    options.AddServerHeader = false;
});
   

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("DefaultConnection"))
    .UseSnakeCaseNamingConvention());

builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

builder.Services.AddSingleton<IPasswordService, PasswordService>();
builder.Services.AddSingleton<IImageService, ImageService>();

// repositories
builder.Services.AddScoped<IUserRepository, UserRepository>();
builder.Services.AddScoped<IRoleRepository, RoleRepository>();
builder.Services.AddScoped<IComponentRepository, ComponentRepository>();
builder.Services.AddScoped<ITemplateRepository, TemplateRepository>();
builder.Services.AddScoped<ITemplateVersionRepository, TemplateVersionRepository>();
builder.Services.AddScoped<IPurchaseRepository, PurchaseRepository>();

// services
builder.Services.AddScoped<IAdminService, AdminService>();
builder.Services.AddScoped<ICreateTemplateService, CreateTemplateService>();
builder.Services.AddScoped<IUpdateTemplateService, UpdateTemplateService>();
builder.Services.AddScoped<IGetTemplateService, GetTemplateService>();
builder.Services.AddScoped<ITemplateVersionService, TemplateVersionService>();
builder.Services.AddScoped<IBoardDataService, BoardDataService>();
builder.Services.AddScoped<IProfileService, ProfileService>();
builder.Services.AddScoped<IAuthService, AuthService>();
builder.Services.AddScoped<IMarketplaceService, MarketplaceService>();

builder.Services
    .AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(options =>
    {
        options.Cookie.HttpOnly = true;
        options.Cookie.SecurePolicy = CookieSecurePolicy.Always;
        options.Cookie.SameSite = SameSiteMode.Lax;
        options.ExpireTimeSpan = TimeSpan.FromHours(8);
        options.SlidingExpiration = true;

        options.Events.OnRedirectToLogin = ctx =>
        {
            ctx.Response.StatusCode = StatusCodes.Status401Unauthorized;
            return Task.CompletedTask;
        };

        options.Events.OnRedirectToAccessDenied = ctx =>
        {
            ctx.Response.StatusCode = StatusCodes.Status403Forbidden;
            return Task.CompletedTask;
        };
    });

builder.Services.AddAuthorization();
builder.Services.Configure<ForwardedHeadersOptions>(options => 
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor |
    ForwardedHeaders.XForwardedProto);

builder.Services.AddAppRateLimiting(builder.Configuration);

builder.Services.Configure<TurnstileSettings>
    (builder.Configuration.GetSection(TurnstileSettings.SectionName));

builder.Services.AddSingleton(TimeProvider.System);
builder.Services.Configure<StripeSettings>
    (builder.Configuration.GetSection(StripeSettings.SectionName));
builder.Services.AddHttpClient<IPaymentGateway, StripePaymentGateway>(client =>
    client.Timeout = TimeSpan.FromSeconds(20));

builder.Services.AddHttpClient<ICaptchaService, TurnstileCaptchaService>(client =>
    client.Timeout = TimeSpan.FromSeconds(10));

// csrf protection
builder.Services.AddAntiforgery(options =>
{
    options.HeaderName = "X-XSRF-TOKEN";
    options.Cookie.Name = "PCBForge.Antiforgery";
    options.Cookie.HttpOnly = true;
    options.Cookie.SecurePolicy = CookieSecurePolicy.Always;
    options.Cookie.SameSite = SameSiteMode.Strict;
});

builder.Services.AddControllers(options =>
        options.Filters.Add<AntiforgeryValidationFilter>());

var app = builder.Build();
app.UseForwardedHeaders();

// app serilog
app.UseSerilogRequestLogging(options =>
{
    options.Logger = app.Services.GetRequiredService<Serilog.ILogger>();

    options.MessageTemplate = "HTTP {RequestMethod} {RequestPath} by user {UserId} from " +
    "{ClientIp} responded {StatusCode} in {Elapsed:0} ms";
    options.EnrichDiagnosticContext = (diagnostic, http) =>
    {
        diagnostic.Set("UserId", http.User.FindFirstValue(ClaimTypes.NameIdentifier) ?? "anonymous");
        diagnostic.Set("ClientIp", http.Connection.RemoteIpAddress?.ToString() ?? "unknown");
    };
    options.GetLevel = (http, elapsed, exception) =>
        exception is not null || http.Response.StatusCode >= 500 ? LogEventLevel.Error
        : http.Response.StatusCode is 403 or 429 ? LogEventLevel.Warning
        : LogEventLevel.Information;
});

app.Use(async (context, next) =>
{
    if (context.Request.Path.StartsWithSegments("/api"))
    {
        context.Response.Headers.XContentTypeOptions = "nosniff";
        context.Response.Headers.ContentSecurityPolicy = "default-src 'none'; frame-ancestors 'none'";
        context.Response.Headers.XFrameOptions = "DENY";
        context.Response.Headers["Referrer-Policy"] = "no-referrer";
    }
    await next();
});

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseAuthentication();
app.UseRateLimiter();
app.UseAuthorization();
app.MapControllers();

app.Run();
