using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using PCBForge.backend.Models.DTOs;

namespace PCBForge.Tests.Api;

public class MarketplaceApiTests : IClassFixture<ApiFactory>
{
    private readonly ApiFactory _factory;

    public MarketplaceApiTests(ApiFactory factory) => _factory = factory;

    private async Task<(HttpClient Owner, int TemplateId)> PublishedTemplate(decimal price)
    {
        var (owner, _) = await Api.SignedInUser(_factory);
        var id = await Api.CreateTemplate(owner);
        var publish = await owner.PutAsJsonAsync($"/api/templates/{id}/visibility", new TemplateVisibilityDto { IsPublic = true, Price = price });
        Assert.Equal(HttpStatusCode.NoContent, publish.StatusCode);
        return (owner, id);
    }

    private static async Task<string> StartCheckout(HttpClient buyer, int id)
    {
        var response = await buyer.PostAsync($"/api/marketplace/templates/{id}/checkout", null);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        return body.GetProperty("clientSecret").GetString()!;
    }

    private async Task<HttpResponseMessage> SendWebhook(string payload, string signature)
    {
        var client = _factory.NewClientWithoutCsrf();
        var request = new HttpRequestMessage(HttpMethod.Post, "/api/marketplace/webhook")
        {
            Content = new StringContent(payload, Encoding.UTF8, "application/json")
        };
        request.Headers.Add("Stripe-Signature", signature);
        return await client.SendAsync(request);
    }

    [Theory]
    [InlineData("GET", "/api/marketplace/templates/1")]
    [InlineData("POST", "/api/marketplace/templates/1/checkout")]
    [InlineData("GET", "/api/marketplace/checkout/cs_test_1")]
    [InlineData("GET", "/api/marketplace/purchases")]
    public async Task Marketplace_needs_a_logged_in_user(string method, string url)
    {
        var response = await _factory.NewClient().SendAsync(new HttpRequestMessage(new HttpMethod(method), url));

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Buying_a_template_end_to_end_opens_it_read_only_and_locks_it()
    {
        var (owner, id) = await PublishedTemplate(12.5m);
        var (buyer, _) = await Api.SignedInUser(_factory);

        Assert.Equal(HttpStatusCode.Forbidden, (await buyer.GetAsync($"/api/templates/{id}/versions")).StatusCode);

        var secret = await StartCheckout(buyer, id);
        var sessionId = _factory.Payments.LastSessionId(id);
        Assert.Equal($"{sessionId}_secret", secret);
        Assert.Equal(1250, _factory.Payments.Requests.Last(r => r.TemplateId == id).AmountCents);

        var before = await buyer.GetFromJsonAsync<CheckoutStatusDto>($"/api/marketplace/checkout/{sessionId}");
        Assert.Equal("open", before!.Status);

        _factory.Payments.Pay(sessionId);
        var after = await buyer.GetFromJsonAsync<CheckoutStatusDto>($"/api/marketplace/checkout/{sessionId}");
        Assert.Equal(("paid", id), (after!.Status, after.TemplateId));

        var versions = await buyer.GetFromJsonAsync<TemplateVersionsDto>($"/api/templates/{id}/versions");
        Assert.False(versions!.CanEdit);
        Assert.False(versions.IsOwner);
        var ownerView = await owner.GetFromJsonAsync<TemplateVersionsDto>($"/api/templates/{id}/versions");
        Assert.False(ownerView!.CanEdit);
        Assert.True(ownerView.IsOwner);

        var purchases = await buyer.GetFromJsonAsync<List<PurchasedTemplateDto>>("/api/marketplace/purchases");
        Assert.Equal(12.5m, Assert.Single(purchases!).PricePaid);
    }

    [Fact]
    public async Task Webhook_records_the_purchase_once_even_when_the_return_page_also_does()
    {
        var (_, id) = await PublishedTemplate(3m);
        var (buyer, _) = await Api.SignedInUser(_factory);
        await StartCheckout(buyer, id);
        var sessionId = _factory.Payments.LastSessionId(id);
        _factory.Payments.Pay(sessionId);

        Assert.Equal(HttpStatusCode.OK, (await SendWebhook(sessionId, FakePaymentGateway.ValidSignature)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await SendWebhook(sessionId, FakePaymentGateway.ValidSignature)).StatusCode);
        await buyer.GetAsync($"/api/marketplace/checkout/{sessionId}");

        Assert.Equal(1, _factory.WithDb(db => db.Purchases.Count(p => p.PaymentReference == sessionId)));
    }

    [Fact]
    public async Task Webhook_with_a_bad_signature_is_refused_and_records_nothing()
    {
        var (_, id) = await PublishedTemplate(3m);
        var (buyer, _) = await Api.SignedInUser(_factory);
        await StartCheckout(buyer, id);
        var sessionId = _factory.Payments.LastSessionId(id);
        _factory.Payments.Pay(sessionId);

        var response = await SendWebhook(sessionId, "forged");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal(0, _factory.WithDb(db => db.Purchases.Count(p => p.PaymentReference == sessionId)));
    }

    [Fact]
    public async Task Webhook_comes_from_stripe_so_it_needs_no_login_or_csrf_token()
    {
        var response = await SendWebhook("cs_test_unknown", FakePaymentGateway.ValidSignature);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Other_endpoints_still_need_the_csrf_token()
    {
        var (buyer, _) = await Api.SignedInUser(_factory);
        var (_, id) = await PublishedTemplate(3m);
        var request = new HttpRequestMessage(HttpMethod.Post, $"/api/marketplace/templates/{id}/checkout");
        request.Headers.Add(CsrfHandler.HeaderName, "forged-token");

        var response = await buyer.SendAsync(request);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.DoesNotContain(_factory.Payments.Requests, r => r.TemplateId == id);
    }

    [Fact]
    public async Task Someone_elses_checkout_cannot_be_looked_up()
    {
        var (_, id) = await PublishedTemplate(3m);
        var (buyer, _) = await Api.SignedInUser(_factory);
        var (stranger, _) = await Api.SignedInUser(_factory);
        await StartCheckout(buyer, id);
        var sessionId = _factory.Payments.LastSessionId(id);
        _factory.Payments.Pay(sessionId);

        var response = await stranger.GetAsync($"/api/marketplace/checkout/{sessionId}");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal(0, _factory.WithDb(db => db.Purchases.Count(p => p.PaymentReference == sessionId)));
    }

    [Fact]
    public async Task Expired_checkout_reports_expired()
    {
        var (_, id) = await PublishedTemplate(3m);
        var (buyer, _) = await Api.SignedInUser(_factory);
        await StartCheckout(buyer, id);
        var sessionId = _factory.Payments.LastSessionId(id);
        _factory.Payments.Expire(sessionId);

        var status = await buyer.GetFromJsonAsync<CheckoutStatusDto>($"/api/marketplace/checkout/{sessionId}");

        Assert.Equal("expired", status!.Status);
    }

    [Fact]
    public async Task Bought_template_cannot_be_bought_again()
    {
        var (_, id) = await PublishedTemplate(3m);
        var (buyer, _) = await Api.SignedInUser(_factory);
        await StartCheckout(buyer, id);
        var sessionId = _factory.Payments.LastSessionId(id);
        _factory.Payments.Pay(sessionId);
        await buyer.GetAsync($"/api/marketplace/checkout/{sessionId}");

        var response = await buyer.PostAsync($"/api/marketplace/templates/{id}/checkout", null);

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
    }

    [Fact]
    public async Task Owner_cannot_buy_their_own_template()
    {
        var (owner, id) = await PublishedTemplate(3m);

        Assert.Equal(HttpStatusCode.BadRequest, (await owner.PostAsync($"/api/marketplace/templates/{id}/checkout", null)).StatusCode);
    }

    [Fact]
    public async Task Private_template_is_not_found_in_the_marketplace()
    {
        var (owner, _) = await Api.SignedInUser(_factory);
        var id = await Api.CreateTemplate(owner);
        var (buyer, _) = await Api.SignedInUser(_factory);

        Assert.Equal(HttpStatusCode.NotFound, (await buyer.GetAsync($"/api/marketplace/templates/{id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await buyer.PostAsync($"/api/marketplace/templates/{id}/checkout", null)).StatusCode);
    }

    [Fact]
    public async Task Free_template_opens_for_any_logged_in_user_without_a_purchase_or_lock()
    {
        var (owner, id) = await PublishedTemplate(0m);
        var (viewer, _) = await Api.SignedInUser(_factory);

        var versions = await viewer.GetFromJsonAsync<TemplateVersionsDto>($"/api/templates/{id}/versions");
        Assert.False(versions!.CanEdit);
        Assert.False(versions.IsOwner);
        Assert.Equal(HttpStatusCode.BadRequest, (await viewer.PostAsync($"/api/marketplace/templates/{id}/checkout", null)).StatusCode);

        var ownerView = await owner.GetFromJsonAsync<TemplateVersionsDto>($"/api/templates/{id}/versions");
        Assert.True(ownerView!.CanEdit);
        Assert.True(ownerView.IsOwner);
        Assert.Equal(0, _factory.WithDb(db => db.Purchases.Count(p => p.TemplateId == id)));
    }

    [Fact]
    public async Task Making_a_free_template_paid_closes_it_again()
    {
        var (owner, id) = await PublishedTemplate(0m);
        var (viewer, _) = await Api.SignedInUser(_factory);
        Assert.Equal(HttpStatusCode.OK, (await viewer.GetAsync($"/api/templates/{id}/versions")).StatusCode);

        await owner.PutAsJsonAsync($"/api/templates/{id}/visibility", new TemplateVisibilityDto { IsPublic = true, Price = 4m });

        Assert.Equal(HttpStatusCode.Forbidden, (await viewer.GetAsync($"/api/templates/{id}/versions")).StatusCode);
    }

    [Fact]
    public async Task Hidden_free_template_does_not_open_for_others()
    {
        var (owner, id) = await PublishedTemplate(0m);
        var (viewer, _) = await Api.SignedInUser(_factory);

        await owner.PutAsJsonAsync($"/api/templates/{id}/visibility", new TemplateVisibilityDto { IsPublic = false });

        Assert.Equal(HttpStatusCode.Forbidden, (await viewer.GetAsync($"/api/templates/{id}/versions")).StatusCode);
    }

    [Theory]
    [InlineData("0.30")]
    [InlineData("20.01")]
    [InlineData("4.999")]
    [InlineData("-1")]
    [InlineData("1000")]
    public async Task Invalid_price_is_refused_by_the_api(string price)
    {
        var (owner, _) = await Api.SignedInUser(_factory);
        var id = await Api.CreateTemplate(owner);

        var response = await owner.PutAsJsonAsync($"/api/templates/{id}/visibility",
            new TemplateVisibilityDto { IsPublic = true, Price = decimal.Parse(price, System.Globalization.CultureInfo.InvariantCulture) });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.False(_factory.WithDb(db => db.Templates.Single(t => t.Id == id).IsPublic));
    }

    [Fact]
    public async Task Template_without_a_price_cannot_be_published()
    {
        var (owner, _) = await Api.SignedInUser(_factory);
        var id = await Api.CreateTemplate(owner);

        var response = await owner.PutAsJsonAsync($"/api/templates/{id}/visibility", new TemplateVisibilityDto { IsPublic = true });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Marketplace_page_shows_the_board_and_price()
    {
        var (_, id) = await PublishedTemplate(6m);
        var (buyer, _) = await Api.SignedInUser(_factory);

        var page = await buyer.GetFromJsonAsync<MarketplaceTemplateDto>($"/api/marketplace/templates/{id}");

        Assert.Equal((6m, 60d, 40d, 2, 0, false, false), (page!.Price, page.Width, page.Height, page.Layers, page.PartCount, page.IsOwner, page.CanOpen));
    }

    [Fact]
    public async Task Home_list_shows_price_and_ownership()
    {
        var (owner, id) = await PublishedTemplate(6m);

        var list = await owner.GetFromJsonAsync<List<PublicTemplateDto>>("/api/templates/latest?count=24");

        var item = Assert.Single(list!, t => t.Id == id);
        Assert.Equal((6m, true, true), (item.Price, item.IsOwner, item.CanOpen));
    }

    [Theory]
    [InlineData("not-a-session")]
    [InlineData("cs_test_missing")]
    public async Task Unknown_checkout_is_not_found(string sessionId)
    {
        var (buyer, _) = await Api.SignedInUser(_factory);

        Assert.Equal(HttpStatusCode.NotFound, (await buyer.GetAsync($"/api/marketplace/checkout/{sessionId}")).StatusCode);
    }
}
