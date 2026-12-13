using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using PCBForge.backend.Models;
using PCBForge.backend.Models.DTOs;
using PCBForge.Tests.Helpers;

namespace PCBForge.Tests.Api;

public class AuthApiTests : IClassFixture<ApiFactory>
{
    private readonly ApiFactory _factory;

    public AuthApiTests(ApiFactory factory) => _factory = factory;

    [Fact]
    public async Task Register_then_login_returns_the_user_with_the_user_role()
    {
        var (client, email) = await Api.SignedInUser(_factory);

        var me = await client.GetFromJsonAsync<UserResponseDto>("/api/auth/me");

        Assert.Equal(email, me!.Email);
        Assert.Equal("user", me.Role);
    }

    [Fact]
    public async Task Login_sets_an_http_only_secure_cookie()
    {
        var client = _factory.NewClient();
        var email = $"{Guid.NewGuid():N}@test.local";
        await client.PostAsJsonAsync("/api/auth/register", new RegisterDto("Test", "User", email, Api.Password) { CaptchaToken = FakeCaptchaService.ValidToken });

        var login = await client.PostAsJsonAsync("/api/auth/login", new LoginDto(email, Api.Password));

        var cookie = Assert.Single(login.Headers.GetValues("Set-Cookie"));
        Assert.Contains("httponly", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("secure", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("samesite=lax", cookie, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task Registering_the_same_email_twice_returns_409_even_with_different_case()
    {
        var client = _factory.NewClient();
        var email = $"{Guid.NewGuid():N}@test.local";
        await client.PostAsJsonAsync("/api/auth/register", new RegisterDto("Test", "User", email, Api.Password) { CaptchaToken = FakeCaptchaService.ValidToken });

        var second = await client.PostAsJsonAsync("/api/auth/register", new RegisterDto("Test", "User", email.ToUpperInvariant(), Api.Password) { CaptchaToken = FakeCaptchaService.ValidToken });

        Assert.Equal(HttpStatusCode.Conflict, second.StatusCode);
    }

    [Theory]
    [InlineData("short1!")]
    [InlineData("alllowercase1!")]
    [InlineData("ALLUPPERCASE1!")]
    [InlineData("NoDigitsHere!")]
    [InlineData("NoSymbols123")]
    public async Task Weak_password_is_rejected_with_400(string password)
    {
        var response = await _factory.NewClient().PostAsJsonAsync("/api/auth/register",
            new RegisterDto("Test", "User", $"{Guid.NewGuid():N}@test.local", password) { CaptchaToken = FakeCaptchaService.ValidToken });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Weak_password_error_names_the_missing_rules()
    {
        var response = await _factory.NewClient().PostAsJsonAsync("/api/auth/register",
            new RegisterDto("Test", "User", $"{Guid.NewGuid():N}@test.local", "nosymbols123") { CaptchaToken = FakeCaptchaService.ValidToken });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains("Password needs an uppercase letter and a symbol.", await response.Content.ReadAsStringAsync());
    }

    [Theory]
    [InlineData("not-an-email")]
    [InlineData("missing@tld")]
    [InlineData("two@@test.local")]
    [InlineData("spa ce@test.local")]
    public async Task Invalid_email_is_rejected_with_400(string email)
    {
        var response = await _factory.NewClient().PostAsJsonAsync("/api/auth/register", new RegisterDto("Test", "User", email, Api.Password) { CaptchaToken = FakeCaptchaService.ValidToken });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task One_letter_name_is_rejected_with_400()
    {
        var response = await _factory.NewClient().PostAsJsonAsync("/api/auth/register",
            new RegisterDto("A", "User", $"{Guid.NewGuid():N}@test.local", Api.Password) { CaptchaToken = FakeCaptchaService.ValidToken });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Wrong_password_returns_401_and_no_cookie()
    {
        var (_, email) = await Api.SignedInUser(_factory);
        var client = _factory.NewClient();

        var response = await client.PostAsJsonAsync("/api/auth/login", new LoginDto(email, "Wrong1!x"));

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.False(response.Headers.Contains("Set-Cookie"));
    }

    [Fact]
    public async Task Password_hash_is_never_returned_by_the_api()
    {
        var (client, _) = await Api.SignedInUser(_factory);

        var json = await client.GetStringAsync("/api/auth/me");

        Assert.DoesNotContain("password", json, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("$2", json);
    }

    [Fact]
    public async Task After_logout_the_session_no_longer_works()
    {
        var (client, _) = await Api.SignedInUser(_factory);

        await client.PostAsync("/api/auth/logout", null);

        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/auth/me")).StatusCode);
    }

    [Fact]
    public async Task Session_of_a_deleted_account_is_rejected()
    {
        var (client, email) = await Api.SignedInUser(_factory);
        _factory.WithDb(db =>
        {
            db.Users.Remove(db.Users.Single(u => u.Email == email));
            return db.SaveChanges();
        });

        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/auth/me")).StatusCode);
    }

    [Fact]
    public async Task Forged_cookie_is_not_accepted()
    {
        var client = _factory.NewClient();
        client.DefaultRequestHeaders.Add("Cookie", ".AspNetCore.Cookies=CfDJ8forgedvaluethatwasnotsignedbytheserver");

        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/auth/me")).StatusCode);
    }
}

public class TemplatesApiTests : IClassFixture<ApiFactory>
{
    private readonly ApiFactory _factory;

    public TemplatesApiTests(ApiFactory factory) => _factory = factory;

    [Theory]
    [InlineData("GET", "/api/templates")]
    [InlineData("POST", "/api/templates/create")]
    [InlineData("DELETE", "/api/templates/1")]
    [InlineData("PUT", "/api/templates/1/visibility")]
    [InlineData("GET", "/api/templates/1/versions")]
    [InlineData("PUT", "/api/users/me/avatar")]
    public async Task Protected_endpoints_return_401_without_login(string method, string url)
    {
        var response = await _factory.NewClient().SendAsync(new HttpRequestMessage(new HttpMethod(method), url));

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Public_home_list_and_component_catalog_work_without_login()
    {
        var client = _factory.NewClient();

        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/templates/latest")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/components")).StatusCode);
    }

    [Fact]
    public async Task New_template_appears_in_my_list_with_one_version()
    {
        var (client, _) = await Api.SignedInUser(_factory);

        var id = await Api.CreateTemplate(client, "My first board");

        var list = await client.GetFromJsonAsync<List<TemplateListItemDto>>("/api/templates");
        var item = Assert.Single(list!);
        Assert.Equal(id, item.Id);
        Assert.Equal(1, item.VersionCount);
        Assert.False(item.IsPublic);
    }

    [Fact]
    public async Task Template_with_an_invalid_board_is_rejected_with_400()
    {
        var (client, _) = await Api.SignedInUser(_factory);

        var response = await client.PostAsJsonAsync("/api/templates/create", Api.NewTemplate("Bad rotation", rotation: 7));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Contains("multiple of 15", await response.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task Same_template_name_twice_is_rejected_with_400()
    {
        var (client, _) = await Api.SignedInUser(_factory);
        await Api.CreateTemplate(client, "Twin");

        var response = await client.PostAsJsonAsync("/api/templates/create", Api.NewTemplate("twin"));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Private_template_is_hidden_from_the_home_page_until_made_public()
    {
        var (client, _) = await Api.SignedInUser(_factory);
        var name = $"Shown {Guid.NewGuid():N}"[..20];
        var id = await Api.CreateTemplate(client, name);
        var anonymous = _factory.NewClient();

        var before = await anonymous.GetFromJsonAsync<List<PublicTemplateDto>>("/api/templates/latest?count=24");
        await client.PutAsJsonAsync($"/api/templates/{id}/visibility", new TemplateVisibilityDto { IsPublic = true, Price = 5m });
        var after = await anonymous.GetFromJsonAsync<List<PublicTemplateDto>>("/api/templates/latest?count=24");

        Assert.DoesNotContain(before!, t => t.Id == id);
        var shown = Assert.Single(after!, t => t.Id == id);
        Assert.False(shown.CanOpen);
    }

    [Fact]
    public async Task Other_user_cannot_read_change_or_delete_my_template()
    {
        var (owner, _) = await Api.SignedInUser(_factory);
        var (other, _) = await Api.SignedInUser(_factory);
        var id = await Api.CreateTemplate(owner);

        Assert.Equal(HttpStatusCode.Forbidden, (await other.GetAsync($"/api/templates/{id}/versions")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await other.PutAsJsonAsync($"/api/templates/{id}/visibility", new TemplateVisibilityDto { IsPublic = true, Price = 5m })).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await other.DeleteAsync($"/api/templates/{id}")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await owner.GetAsync($"/api/templates/{id}/versions")).StatusCode);
    }

    [Fact]
    public async Task Owner_can_delete_a_template_and_it_is_gone_afterwards()
    {
        var (client, _) = await Api.SignedInUser(_factory);
        var id = await Api.CreateTemplate(client);

        Assert.Equal(HttpStatusCode.NoContent, (await client.DeleteAsync($"/api/templates/{id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.DeleteAsync($"/api/templates/{id}")).StatusCode);
        Assert.Equal(0, _factory.WithDb(db => db.TemplateVersions.Count(v => v.TemplateId == id)));
    }

    [Fact]
    public async Task Version_flow_new_version_then_delete_it_and_the_last_one_stays()
    {
        var (client, _) = await Api.SignedInUser(_factory);
        var id = await Api.CreateTemplate(client);
        var board = new { board = new { width = 60, height = 40, layers = 2 }, placedComponents = Array.Empty<object>() };

        var created = await client.PostAsJsonAsync($"/api/templates/{id}/versions", board);
        var versionId = await created.Content.ReadFromJsonAsync<int>();
        var list = await client.GetFromJsonAsync<TemplateVersionsDto>($"/api/templates/{id}/versions");

        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        Assert.Equal(["VERSION_1", "VERSION_2"], list!.Versions.Select(v => v.Name));
        Assert.Equal(HttpStatusCode.NoContent, (await client.DeleteAsync($"/api/templates/{id}/versions/{versionId}")).StatusCode);
        var last = list.Versions[0].Id;
        Assert.Equal(HttpStatusCode.BadRequest, (await client.DeleteAsync($"/api/templates/{id}/versions/{last}")).StatusCode);
    }

    [Fact]
    public async Task Sold_template_is_locked_for_its_owner()
    {
        var (owner, _) = await Api.SignedInUser(_factory);
        var id = await Api.CreateTemplate(owner);
        var versionId = _factory.WithDb(db =>
        {
            var buyer = Seed.User(db);
            Seed.Purchase(db, buyer, db.Templates.Single(t => t.Id == id));
            return db.TemplateVersions.Single(v => v.TemplateId == id).Id;
        });
        var board = new { board = new { width = 60, height = 40, layers = 2 }, placedComponents = Array.Empty<object>() };

        Assert.Equal(HttpStatusCode.Conflict, (await owner.PutAsJsonAsync($"/api/templates/{id}/versions/{versionId}", board)).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await owner.DeleteAsync($"/api/templates/{id}")).StatusCode);
        var versions = await owner.GetFromJsonAsync<TemplateVersionsDto>($"/api/templates/{id}/versions");
        Assert.False(versions!.CanEdit);
    }

    [Fact]
    public async Task Buyer_can_open_a_purchased_template_but_not_edit_it()
    {
        var (owner, _) = await Api.SignedInUser(_factory);
        var (buyer, buyerEmail) = await Api.SignedInUser(_factory);
        var id = await Api.CreateTemplate(owner);
        _factory.WithDb(db =>
        {
            Seed.Purchase(db, db.Users.Single(u => u.Email == buyerEmail), db.Templates.Single(t => t.Id == id));
            return 0;
        });

        var versions = await buyer.GetFromJsonAsync<TemplateVersionsDto>($"/api/templates/{id}/versions");

        Assert.False(versions!.CanEdit);
        Assert.Equal(HttpStatusCode.Forbidden, (await buyer.DeleteAsync($"/api/templates/{id}")).StatusCode);
    }

    [Theory]
    [InlineData("/api/images/previews/..%2F..%2Fappsettings.json")]
    [InlineData("/api/images/secrets/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.jpg")]
    [InlineData("/api/images/previews/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.jpg")]
    public async Task Image_endpoint_returns_404_for_unsafe_or_missing_files(string url)
    {
        Assert.Equal(HttpStatusCode.NotFound, (await _factory.NewClient().GetAsync(url)).StatusCode);
    }
}

public class AdminApiTests : IClassFixture<ApiFactory>
{
    private readonly ApiFactory _factory;

    public AdminApiTests(ApiFactory factory) => _factory = factory;

    public static TheoryData<string, string> AdminEndpoints => new()
    {
        { "GET", "/api/admin/templates" },
        { "DELETE", "/api/admin/templates/1" },
        { "PUT", "/api/admin/templates/1/hide" },
        { "PUT", "/api/admin/templates/1/unhide" },
    };

    [Theory]
    [MemberData(nameof(AdminEndpoints))]
    public async Task Admin_endpoints_return_401_without_login(string method, string url)
    {
        var response = await _factory.NewClient().SendAsync(new HttpRequestMessage(new HttpMethod(method), url));

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Theory]
    [MemberData(nameof(AdminEndpoints))]
    public async Task Admin_endpoints_return_403_for_a_normal_user(string method, string url)
    {
        var (client, _) = await Api.SignedInUser(_factory);

        var response = await client.SendAsync(new HttpRequestMessage(new HttpMethod(method), url));

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task Admin_sees_every_template_with_its_owner()
    {
        var (user, userEmail) = await Api.SignedInUser(_factory);
        var id = await Api.CreateTemplate(user);
        var (admin, _) = await Api.SignedInUser(_factory, "admin");

        var list = await admin.GetFromJsonAsync<List<AdminTemplateDto>>("/api/admin/templates");

        var item = Assert.Single(list!, t => t.Id == id);
        Assert.Equal(userEmail, item.OwnerEmail);
    }

    [Fact]
    public async Task Admin_can_hide_and_delete_another_users_template()
    {
        var (user, _) = await Api.SignedInUser(_factory);
        var id = await Api.CreateTemplate(user);
        await user.PutAsJsonAsync($"/api/templates/{id}/visibility", new TemplateVisibilityDto { IsPublic = true, Price = 5m });
        var (admin, _) = await Api.SignedInUser(_factory, "admin");

        Assert.Equal(HttpStatusCode.NoContent, (await admin.PutAsync($"/api/admin/templates/{id}/hide", null)).StatusCode);
        Assert.False(_factory.WithDb(db => db.Templates.Single(t => t.Id == id).IsPublic));
        Assert.Equal(HttpStatusCode.NoContent, (await admin.DeleteAsync($"/api/admin/templates/{id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await admin.DeleteAsync($"/api/admin/templates/{id}")).StatusCode);
    }

    [Fact]
    public async Task Admin_can_undo_a_hide()
    {
        var (user, _) = await Api.SignedInUser(_factory);
        var id = await Api.CreateTemplate(user);
        await user.PutAsJsonAsync($"/api/templates/{id}/visibility", new TemplateVisibilityDto { IsPublic = true, Price = 5m });
        var (admin, _) = await Api.SignedInUser(_factory, "admin");

        Assert.Equal(HttpStatusCode.NoContent, (await admin.PutAsync($"/api/admin/templates/{id}/hide", null)).StatusCode);
        var hidden = (await admin.GetFromJsonAsync<List<AdminTemplateDto>>("/api/admin/templates"))!.Single(t => t.Id == id);
        Assert.False(hidden.IsPublic);
        Assert.True(hidden.HiddenByAdmin);

        Assert.Equal(HttpStatusCode.NoContent, (await admin.PutAsync($"/api/admin/templates/{id}/unhide", null)).StatusCode);
        var shown = (await admin.GetFromJsonAsync<List<AdminTemplateDto>>("/api/admin/templates"))!.Single(t => t.Id == id);
        Assert.True(shown.IsPublic);
        Assert.False(shown.HiddenByAdmin);
    }

    [Fact]
    public async Task Admin_cannot_publish_a_template_its_owner_kept_private()
    {
        var (user, _) = await Api.SignedInUser(_factory);
        var id = await Api.CreateTemplate(user);
        await user.PutAsJsonAsync($"/api/templates/{id}/visibility", new TemplateVisibilityDto { IsPublic = false, Price = 5m });
        var (admin, _) = await Api.SignedInUser(_factory, "admin");

        Assert.Equal(HttpStatusCode.Conflict, (await admin.PutAsync($"/api/admin/templates/{id}/unhide", null)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await admin.PutAsync("/api/admin/templates/999999/unhide", null)).StatusCode);
        Assert.False(_factory.WithDb(db => db.Templates.Single(t => t.Id == id).IsPublic));
    }

    [Fact]
    public async Task Admin_cannot_delete_a_sold_template_but_can_hide_it()
    {
        var (user, _) = await Api.SignedInUser(_factory);
        var id = await Api.CreateTemplate(user);
        _factory.WithDb(db =>
        {
            Seed.Purchase(db, Seed.User(db), db.Templates.Single(t => t.Id == id));
            return 0;
        });
        var (admin, _) = await Api.SignedInUser(_factory, "admin");

        Assert.Equal(HttpStatusCode.Conflict, (await admin.DeleteAsync($"/api/admin/templates/{id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await admin.PutAsync($"/api/admin/templates/{id}/hide", null)).StatusCode);
    }

    [Fact]
    public async Task Admin_cookie_stops_working_as_soon_as_the_role_is_removed_in_the_database()
    {
        var (admin, email) = await Api.SignedInUser(_factory, "admin");
        Assert.Equal(HttpStatusCode.OK, (await admin.GetAsync("/api/admin/templates")).StatusCode);

        _factory.WithDb(db =>
        {
            db.Users.Single(u => u.Email == email).RoleId = Seed.Role(db, "user").Id;
            return db.SaveChanges();
        });

        Assert.Equal(HttpStatusCode.Forbidden, (await admin.GetAsync("/api/admin/templates")).StatusCode);
    }
}

public class CsrfApiTests : IClassFixture<ApiFactory>
{
    private readonly ApiFactory _factory;

    public CsrfApiTests(ApiFactory factory) => _factory = factory;

    private static async Task<string> Token(HttpClient client)
    {
        var body = await client.GetFromJsonAsync<JsonElement>("/api/auth/csrf");
        return body.GetProperty("token").GetString()!;
    }

    private static HttpRequestMessage Post(string url, object body, string? token)
    {
        var request = new HttpRequestMessage(HttpMethod.Post, url) { Content = JsonContent.Create(body) };
        if (token != null) request.Headers.Add(CsrfHandler.HeaderName, token);
        return request;
    }

    private async Task<HttpClient> SignedInWithoutHandler()
    {
        var client = _factory.NewClientWithoutCsrf();
        var email = $"{Guid.NewGuid():N}@test.local";
        (await client.SendAsync(Post("/api/auth/register", new RegisterDto("Test", "User", email, Api.Password) { CaptchaToken = FakeCaptchaService.ValidToken }, await Token(client)))).EnsureSuccessStatusCode();
        (await client.SendAsync(Post("/api/auth/login", new LoginDto(email, Api.Password), await Token(client)))).EnsureSuccessStatusCode();
        return client;
    }

    [Fact]
    public async Task Token_endpoint_returns_a_token_and_sets_a_strict_http_only_cookie()
    {
        var response = await _factory.NewClientWithoutCsrf().GetAsync("/api/auth/csrf");

        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.False(string.IsNullOrWhiteSpace(body.GetProperty("token").GetString()));
        var cookie = Assert.Single(response.Headers.GetValues("Set-Cookie"));
        Assert.Contains("httponly", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("secure", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("samesite=strict", cookie, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain(body.GetProperty("token").GetString()!, cookie);
    }

    [Fact]
    public async Task Request_without_the_token_header_is_rejected_and_changes_nothing()
    {
        var client = await SignedInWithoutHandler();

        var response = await client.SendAsync(Post("/api/templates/create", Api.NewTemplate("No token"), null));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(0, _factory.WithDb(db => db.Templates.Count(t => t.Name == "No token")));
    }

    [Fact]
    public async Task Request_with_a_valid_token_goes_through()
    {
        var client = await SignedInWithoutHandler();

        var response = await client.SendAsync(Post("/api/templates/create", Api.NewTemplate("With token"), await Token(client)));

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
    }

    [Fact]
    public async Task Token_taken_from_another_session_is_rejected()
    {
        var victim = await SignedInWithoutHandler();
        var attacker = await SignedInWithoutHandler();
        var attackerToken = await Token(attacker);

        var response = await victim.SendAsync(Post("/api/templates/create", Api.NewTemplate("Forged"), attackerToken));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Made_up_token_is_rejected()
    {
        var client = await SignedInWithoutHandler();

        var response = await client.SendAsync(Post("/api/templates/create", Api.NewTemplate("Made up"), "CfDJ8-not-a-real-token"));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Token_from_before_login_stops_working_after_login()
    {
        var client = _factory.NewClientWithoutCsrf();
        var email = $"{Guid.NewGuid():N}@test.local";
        var anonymousToken = await Token(client);
        await client.SendAsync(Post("/api/auth/register", new RegisterDto("Test", "User", email, Api.Password) { CaptchaToken = FakeCaptchaService.ValidToken }, anonymousToken));
        await client.SendAsync(Post("/api/auth/login", new LoginDto(email, Api.Password), anonymousToken));

        var response = await client.SendAsync(Post("/api/templates/create", Api.NewTemplate("Old token"), anonymousToken));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Login_without_a_token_is_rejected()
    {
        var client = _factory.NewClientWithoutCsrf();

        var response = await client.SendAsync(Post("/api/auth/login", new LoginDto("someone@test.local", Api.Password), null));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.False(response.Headers.Contains("Set-Cookie"));
    }

    [Fact]
    public async Task Token_rejection_has_its_own_error_code_so_the_frontend_can_retry()
    {
        var client = await SignedInWithoutHandler();

        var response = await client.SendAsync(Post("/api/templates/create", Api.NewTemplate("Error code"), null));

        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("csrf_token_invalid", body.GetProperty("code").GetString());
        Assert.False(string.IsNullOrWhiteSpace(body.GetProperty("message").GetString()));
    }

    [Fact]
    public async Task Normal_validation_errors_do_not_use_the_token_error_code()
    {
        var (client, _) = await Api.SignedInUser(_factory);

        var response = await client.PostAsJsonAsync("/api/templates/create", Api.NewTemplate("Bad", rotation: 7));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.DoesNotContain("csrf_token_invalid", await response.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task Read_only_requests_do_not_need_a_token()
    {
        var client = await SignedInWithoutHandler();

        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/templates")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/auth/me")).StatusCode);
    }
}

public class XssApiTests : IClassFixture<ApiFactory>
{
    private const string Payload = "<img src=x onerror=\"alert(1)\"><script>alert(1)</script>";

    private readonly ApiFactory _factory;

    public XssApiTests(ApiFactory factory) => _factory = factory;

    public static TheoryData<string> ApiUrls => new()
    {
        "/api/templates/latest",
        "/api/components",
        "/api/auth/me",
        "/api/auth/csrf",
        "/api/images/previews/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.jpg",
        "/api/does-not-exist",
    };

    [Theory]
    [MemberData(nameof(ApiUrls))]
    public async Task Every_api_response_forbids_content_sniffing_and_running_anything(string url)
    {
        var response = await _factory.NewClient().GetAsync(url);

        Assert.Equal("nosniff", Assert.Single(response.Headers.GetValues("X-Content-Type-Options")));
        var csp = Assert.Single(response.Headers.GetValues("Content-Security-Policy"));
        Assert.Contains("default-src 'none'", csp);
        Assert.Contains("frame-ancestors 'none'", csp);
    }

    [Fact]
    public async Task Html_in_template_fields_is_stored_as_is_and_returned_only_as_json()
    {
        var (client, _) = await Api.SignedInUser(_factory);
        var create = await client.PostAsJsonAsync("/api/templates/create", new
        {
            name = "XSS " + Payload,
            description = Payload,
            board = new { width = 60, height = 40, layers = 2 },
            placedComponents = Array.Empty<object>(),
        });
        create.EnsureSuccessStatusCode();

        var response = await client.GetAsync("/api/templates");

        Assert.Equal("application/json", response.Content.Headers.ContentType!.MediaType);
        var list = await response.Content.ReadFromJsonAsync<List<TemplateListItemDto>>();
        var item = Assert.Single(list!);
        Assert.Equal("XSS " + Payload, item.Name);
        Assert.Equal(Payload, item.Description);
    }

    [Fact]
    public async Task Error_messages_that_repeat_user_input_are_sent_as_json_or_plain_text_never_html()
    {
        var (client, _) = await Api.SignedInUser(_factory);
        await Api.CreateTemplate(client, Payload[..40]);

        var response = await client.PostAsJsonAsync("/api/templates/create", Api.NewTemplate(Payload[..40]));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.NotEqual("text/html", response.Content.Headers.ContentType?.MediaType);
        Assert.Equal("nosniff", Assert.Single(response.Headers.GetValues("X-Content-Type-Options")));
    }

    [Fact]
    public async Task Responses_outside_the_api_do_not_get_the_strict_api_policy()
    {
        var response = await _factory.NewClient().GetAsync("/swagger/index.html");

        Assert.False(response.Headers.Contains("Content-Security-Policy"));
    }
}
