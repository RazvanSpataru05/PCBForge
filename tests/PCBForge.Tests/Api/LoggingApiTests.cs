using System.Net;
using System.Net.Http.Json;
using System.Text;
using PCBForge.backend.Models.DTOs;

namespace PCBForge.Tests.Api;

public class LoggingApiTests : IClassFixture<ApiFactory>
{
    private readonly ApiFactory _factory;

    public LoggingApiTests(ApiFactory factory) => _factory = factory;

    private async Task<string> WaitForLog(string expected)
    {
        for (var attempt = 0; attempt < 40; attempt++)
        {
            var log = _factory.ReadLog();
            if (log.Contains(expected)) return log;
            await Task.Delay(50);
        }
        return _factory.ReadLog();
    }

    private int UserId(string email) => _factory.WithDb(db => db.Users.Single(u => u.Email == email).Id);

    [Fact]
    public async Task Log_file_is_written_once_a_day_in_the_logs_folder()
    {
        await _factory.NewClient().GetAsync("/api/auth/me");
        await WaitForLog("/api/auth/me");

        var file = Assert.Single(Directory.GetFiles(_factory.LogDirectory, $"pcbforge-{DateTime.Now:yyyyMMdd}.log"));
        Assert.True(new FileInfo(file).Length > 0);
    }

    [Fact]
    public async Task Login_and_logout_are_logged_with_the_user_id_but_without_email_or_password()
    {
        var (client, email) = await Api.SignedInUser(_factory);
        var id = UserId(email);
        await client.PostAsync("/api/auth/logout", null);

        var log = await WaitForLog($"User {id} logged out");

        Assert.Contains($"User {id} registered", log);
        Assert.Contains($"User {id} logged in", log);
        Assert.Contains($"User {id} logged out", log);
        Assert.DoesNotContain(email, log);
        Assert.DoesNotContain(Api.Password, log);
    }

    [Fact]
    public async Task Failed_login_is_a_warning_without_the_email_or_password_that_was_tried()
    {
        var email = $"nobody-{Guid.NewGuid():N}@test.local";
        var response = await _factory.NewClient().PostAsJsonAsync("/api/auth/login", new LoginDto(email, "Wrong-pass1!"));
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);

        var log = await WaitForLog("[WRN] PCBForge.backend.Controllers.AuthController: Failed login from");

        Assert.Contains("[WRN] PCBForge.backend.Controllers.AuthController: Failed login from", log);
        Assert.DoesNotContain(email, log);
        Assert.DoesNotContain("Wrong-pass1!", log);
    }

    [Fact]
    public async Task Every_request_is_logged_with_the_user_who_made_it_and_the_result()
    {
        var (client, email) = await Api.SignedInUser(_factory);
        var id = UserId(email);
        var templateId = await Api.CreateTemplate(client);
        await client.DeleteAsync($"/api/templates/{templateId}");

        var log = await WaitForLog($"HTTP DELETE /api/templates/{templateId} by user {id}");

        Assert.Matches($@"HTTP POST /api/templates/create by user {id} from \S+ responded 20\d in \d+ ms", log);
        Assert.Matches($@"HTTP DELETE /api/templates/{templateId} by user {id} from \S+ responded 204 in \d+ ms", log);
    }

    [Fact]
    public async Task Requests_without_login_are_logged_as_anonymous()
    {
        await _factory.NewClient().GetAsync("/api/templates");

        var log = await WaitForLog("HTTP GET /api/templates by user anonymous");

        Assert.Matches(@"HTTP GET /api/templates by user anonymous from \S+ responded 401", log);
    }

    [Fact]
    public async Task Query_strings_are_not_written_to_the_log()
    {
        var (client, _) = await Api.SignedInUser(_factory);
        await client.GetAsync("/api/marketplace/checkout/cs_test_secret?session_id=cs_test_secret_value");

        var log = await WaitForLog("HTTP GET /api/marketplace/checkout/cs_test_secret by user");

        Assert.DoesNotContain("cs_test_secret_value", log);
    }

    [Fact]
    public async Task Creating_a_template_is_logged_with_its_new_id()
    {
        var (client, email) = await Api.SignedInUser(_factory);
        var templateId = await Api.CreateTemplate(client);

        var log = await WaitForLog($"User {UserId(email)} created template {templateId}");

        Assert.Contains($"User {UserId(email)} created template {templateId}", log);
    }

    [Fact]
    public async Task Admin_hide_unhide_and_delete_are_warnings_that_name_the_admin_and_the_template()
    {
        var (owner, _) = await Api.SignedInUser(_factory);
        var templateId = await Api.CreateTemplate(owner);
        await owner.PutAsJsonAsync($"/api/templates/{templateId}/visibility", new TemplateVisibilityDto { IsPublic = true, Price = 5m });
        var (admin, adminEmail) = await Api.SignedInUser(_factory, "admin");
        var adminId = UserId(adminEmail);

        Assert.Equal(HttpStatusCode.NoContent, (await admin.PutAsync($"/api/admin/templates/{templateId}/hide", null)).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await admin.PutAsync($"/api/admin/templates/{templateId}/unhide", null)).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await admin.DeleteAsync($"/api/admin/templates/{templateId}")).StatusCode);

        var log = await WaitForLog($"Admin {adminId} deleted template {templateId}");

        Assert.Contains($"[WRN] PCBForge.backend.Controllers.AdminController: Admin {adminId} hid template {templateId}", log);
        Assert.Contains($"[WRN] PCBForge.backend.Controllers.AdminController: Admin {adminId} unhid template {templateId}", log);
        Assert.Contains($"[WRN] PCBForge.backend.Controllers.AdminController: Admin {adminId} deleted template {templateId}", log);
    }

    [Fact]
    public async Task A_purchase_is_logged_once_with_buyer_template_and_amount()
    {
        var (owner, _) = await Api.SignedInUser(_factory);
        var templateId = await Api.CreateTemplate(owner);
        await owner.PutAsJsonAsync($"/api/templates/{templateId}/visibility", new TemplateVisibilityDto { IsPublic = true, Price = 7.5m });
        var (buyer, buyerEmail) = await Api.SignedInUser(_factory);
        await buyer.PostAsync($"/api/marketplace/templates/{templateId}/checkout", null);
        var sessionId = _factory.Payments.LastSessionId(templateId);
        _factory.Payments.Pay(sessionId);

        await SendWebhook(sessionId, FakePaymentGateway.ValidSignature);
        await SendWebhook(sessionId, FakePaymentGateway.ValidSignature);

        var expected = $"User {UserId(buyerEmail)} bought template {templateId} for 7.5 EUR (checkout {sessionId})";
        var log = await WaitForLog(expected);

        Assert.Single(log.Split('\n'), line => line.Contains(expected));
    }

    [Fact]
    public async Task A_forged_payment_webhook_is_logged_as_a_warning()
    {
        var response = await SendWebhook("cs_test_forged_log", "forged");
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);

        var log = await WaitForLog("Rejected a payment webhook from");

        Assert.Contains("[WRN] PCBForge.backend.Controllers.MarketplaceController: Rejected a payment webhook from", log);
    }

    [Fact]
    public async Task Forbidden_requests_are_warnings_and_normal_ones_are_information()
    {
        var (owner, _) = await Api.SignedInUser(_factory);
        var templateId = await Api.CreateTemplate(owner);
        var (other, otherEmail) = await Api.SignedInUser(_factory);
        var otherId = UserId(otherEmail);

        await other.DeleteAsync($"/api/templates/{templateId}");
        await other.GetAsync("/api/templates");

        var log = await WaitForLog($"HTTP GET /api/templates by user {otherId}");

        Assert.Matches($@"\[WRN\] Serilog\.AspNetCore\.RequestLoggingMiddleware: HTTP DELETE /api/templates/{templateId} by user {otherId} from \S+ responded 403", log);
        Assert.Matches($@"\[INF\] Serilog\.AspNetCore\.RequestLoggingMiddleware: HTTP GET /api/templates by user {otherId} from \S+ responded 200", log);
    }

    private async Task<HttpResponseMessage> SendWebhook(string payload, string signature)
    {
        var request = new HttpRequestMessage(HttpMethod.Post, "/api/marketplace/webhook")
        {
            Content = new StringContent(payload, Encoding.UTF8, "application/json")
        };
        request.Headers.Add("Stripe-Signature", signature);
        return await _factory.NewClientWithoutCsrf().SendAsync(request);
    }
}
