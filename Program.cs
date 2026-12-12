using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.HttpOverrides;
using PCBForge.backend.Data;
using PCBForge.backend.Repositories;
using PCBForge.backend.Services;
using PCBForge.backend.Filters;
using PCBForge.backend.Utils;

var builder = WebApplication.CreateBuilder(args);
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

builder.Services.AddScoped<IUserRepository, UserRepository>();
builder.Services.AddScoped<IRoleRepository, RoleRepository>();
builder.Services.AddScoped<IComponentRepository, ComponentRepository>();
builder.Services.AddScoped<ITemplateRepository, TemplateRepository>();
builder.Services.AddScoped<ITemplateVersionRepository, TemplateVersionRepository>();
builder.Services.AddScoped<IPurchaseRepository, PurchaseRepository>();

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
