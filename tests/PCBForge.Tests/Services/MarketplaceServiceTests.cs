using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;
using PCBForge.backend.Exceptions;
using PCBForge.backend.Models;
using PCBForge.backend.Models.DTOs;
using PCBForge.backend.Repositories;
using PCBForge.backend.Services;

namespace PCBForge.Tests.Services;

public class MarketplaceServiceTests
{
    private const int OwnerId = 1;
    private const int BuyerId = 2;
    private const int TemplateId = 10;
    private const string SessionId = "cs_test_abc123";

    private readonly Mock<ITemplateRepository> _templates = new();
    private readonly Mock<ITemplateVersionRepository> _versions = new();
    private readonly Mock<IPurchaseRepository> _purchases = new();
    private readonly Mock<IBoardDataService> _boards = new();
    private readonly Mock<IPaymentGateway> _gateway = new();
    private readonly Template _template = new()
    {
        Id = TemplateId,
        OwnerId = OwnerId,
        Name = "Sensor board",
        PreviewImagePath = "previews/a.jpg",
        IsPublic = true,
    };
    private readonly MarketplaceService _service;

    public MarketplaceServiceTests()
    {
        _templates.Setup(r => r.GetByIdAsync(TemplateId)).ReturnsAsync(_template);
        _templates.Setup(r => r.GetCurrentPriceAsync(TemplateId)).ReturnsAsync(12.5m);
        _gateway.Setup(g => g.CreateCheckoutSessionAsync(It.IsAny<CheckoutRequest>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(Session(isPaid: false, clientSecret: "secret_123"));
        _service = new MarketplaceService(_templates.Object, _versions.Object, _purchases.Object, _boards.Object,
            _gateway.Object, NullLogger<MarketplaceService>.Instance);
    }

    private static CheckoutSession Session(bool isPaid, string status = "complete", int userId = BuyerId,
        string? clientSecret = null, long amount = 1250) =>
        new(SessionId, clientSecret, status, isPaid, amount, TemplateId, userId);

    private void NoCheckoutStarted() =>
        _gateway.Verify(g => g.CreateCheckoutSessionAsync(It.IsAny<CheckoutRequest>(), It.IsAny<CancellationToken>()), Times.Never);

    [Fact]
    public async Task Checkout_charges_the_current_price_in_cents_and_returns_the_client_secret()
    {
        var secret = await _service.StartCheckoutAsync(TemplateId, BuyerId);

        Assert.Equal("secret_123", secret);
        _gateway.Verify(g => g.CreateCheckoutSessionAsync(
            new CheckoutRequest(TemplateId, BuyerId, "Sensor board", 1250), It.IsAny<CancellationToken>()), Times.Once);
    }

    [Fact]
    public async Task Missing_template_cannot_be_bought()
    {
        await Assert.ThrowsAsync<TemplateDoesNotExistException>(() => _service.StartCheckoutAsync(999, BuyerId));
        NoCheckoutStarted();
    }

    [Fact]
    public async Task Private_template_looks_missing_to_buyers()
    {
        _template.IsPublic = false;

        await Assert.ThrowsAsync<TemplateDoesNotExistException>(() => _service.StartCheckoutAsync(TemplateId, BuyerId));
        NoCheckoutStarted();
    }

    [Fact]
    public async Task Owner_cannot_buy_their_own_template()
    {
        await Assert.ThrowsAsync<TemplateNotForSaleException>(() => _service.StartCheckoutAsync(TemplateId, OwnerId));
        NoCheckoutStarted();
    }

    [Fact]
    public async Task Template_without_a_price_is_not_for_sale()
    {
        _templates.Setup(r => r.GetCurrentPriceAsync(TemplateId)).ReturnsAsync((decimal?)null);

        await Assert.ThrowsAsync<TemplateNotForSaleException>(() => _service.StartCheckoutAsync(TemplateId, BuyerId));
        NoCheckoutStarted();
    }

    [Fact]
    public async Task Free_template_is_opened_not_bought()
    {
        _templates.Setup(r => r.GetCurrentPriceAsync(TemplateId)).ReturnsAsync(0m);

        var ex = await Assert.ThrowsAsync<TemplateNotForSaleException>(() => _service.StartCheckoutAsync(TemplateId, BuyerId));
        Assert.Contains("free", ex.Message);
        NoCheckoutStarted();
    }

    [Fact]
    public async Task Template_cannot_be_bought_twice()
    {
        _purchases.Setup(r => r.HasUserPurchasedAsync(BuyerId, TemplateId)).ReturnsAsync(true);

        await Assert.ThrowsAsync<TemplateAlreadyOwnedException>(() => _service.StartCheckoutAsync(TemplateId, BuyerId));
        NoCheckoutStarted();
    }

    [Fact]
    public async Task Session_without_a_client_secret_is_reported_as_a_provider_error()
    {
        _gateway.Setup(g => g.CreateCheckoutSessionAsync(It.IsAny<CheckoutRequest>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync(Session(isPaid: false, clientSecret: null));

        await Assert.ThrowsAsync<PaymentProviderException>(() => _service.StartCheckoutAsync(TemplateId, BuyerId));
    }

    [Theory]
    [InlineData("")]
    [InlineData("abc")]
    [InlineData("cs_test/../../v1/customers")]
    [InlineData("pi_123")]
    public async Task Malformed_session_id_is_rejected_without_asking_stripe(string sessionId)
    {
        await Assert.ThrowsAsync<CheckoutDoesNotExistException>(() => _service.GetCheckoutStatusAsync(sessionId, BuyerId));
        _gateway.Verify(g => g.GetCheckoutSessionAsync(It.IsAny<string>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Unknown_session_does_not_exist()
    {
        await Assert.ThrowsAsync<CheckoutDoesNotExistException>(() => _service.GetCheckoutStatusAsync(SessionId, BuyerId));
    }

    [Fact]
    public async Task Another_users_session_looks_missing()
    {
        _gateway.Setup(g => g.GetCheckoutSessionAsync(SessionId, It.IsAny<CancellationToken>())).ReturnsAsync(Session(isPaid: true, userId: 99));

        await Assert.ThrowsAsync<CheckoutDoesNotExistException>(() => _service.GetCheckoutStatusAsync(SessionId, BuyerId));
        _purchases.Verify(r => r.AddAsync(It.IsAny<Purchase>()), Times.Never);
    }

    [Fact]
    public async Task Paid_session_records_the_purchase_with_the_amount_stripe_charged()
    {
        _gateway.Setup(g => g.GetCheckoutSessionAsync(SessionId, It.IsAny<CancellationToken>())).ReturnsAsync(Session(isPaid: true, amount: 999));

        var status = await _service.GetCheckoutStatusAsync(SessionId, BuyerId);

        Assert.Equal("paid", status.Status);
        Assert.Equal(TemplateId, status.TemplateId);
        Assert.Equal("Sensor board", status.TemplateName);
        _purchases.Verify(r => r.AddAsync(It.Is<Purchase>(p =>
            p.UserId == BuyerId && p.TemplateId == TemplateId && p.PricePaid == 9.99m
            && p.PaymentReference == SessionId && p.Status == "succeeded")), Times.Once);
    }

    [Theory]
    [InlineData("expired", "expired")]
    [InlineData("complete", "processing")]
    [InlineData("open", "open")]
    public async Task Unpaid_sessions_report_their_state_and_record_nothing(string stripeStatus, string expected)
    {
        _gateway.Setup(g => g.GetCheckoutSessionAsync(SessionId, It.IsAny<CancellationToken>()))
            .ReturnsAsync(Session(isPaid: false, status: stripeStatus));

        var status = await _service.GetCheckoutStatusAsync(SessionId, BuyerId);

        Assert.Equal(expected, status.Status);
        _purchases.Verify(r => r.AddAsync(It.IsAny<Purchase>()), Times.Never);
    }

    [Fact]
    public async Task Webhook_for_a_paid_checkout_records_the_purchase()
    {
        _gateway.Setup(g => g.ReadPaidCheckoutEvent("body", "sig")).Returns(Session(isPaid: true));

        await _service.HandleWebhookAsync("body", "sig");

        _purchases.Verify(r => r.AddAsync(It.Is<Purchase>(p => p.PaymentReference == SessionId)), Times.Once);
    }

    [Fact]
    public async Task Webhook_for_an_event_we_ignore_records_nothing()
    {
        await _service.HandleWebhookAsync("body", "sig");

        _purchases.Verify(r => r.AddAsync(It.IsAny<Purchase>()), Times.Never);
    }

    [Fact]
    public async Task Webhook_with_a_bad_signature_is_rejected()
    {
        _gateway.Setup(g => g.ReadPaidCheckoutEvent("body", "forged")).Throws(new InvalidWebhookException("bad"));

        await Assert.ThrowsAsync<InvalidWebhookException>(() => _service.HandleWebhookAsync("body", "forged"));
        _purchases.Verify(r => r.AddAsync(It.IsAny<Purchase>()), Times.Never);
    }

    [Fact]
    public async Task Same_payment_reported_twice_is_recorded_once()
    {
        _gateway.Setup(g => g.ReadPaidCheckoutEvent("body", "sig")).Returns(Session(isPaid: true));
        _purchases.Setup(r => r.ExistsByReferenceAsync(SessionId)).ReturnsAsync(true);

        await _service.HandleWebhookAsync("body", "sig");

        _purchases.Verify(r => r.AddAsync(It.IsAny<Purchase>()), Times.Never);
    }

    [Fact]
    public async Task Webhook_and_return_page_racing_each_other_still_record_once()
    {
        _gateway.Setup(g => g.ReadPaidCheckoutEvent("body", "sig")).Returns(Session(isPaid: true));
        _purchases.SetupSequence(r => r.ExistsByReferenceAsync(SessionId)).ReturnsAsync(false).ReturnsAsync(true);
        _purchases.Setup(r => r.AddAsync(It.IsAny<Purchase>())).ThrowsAsync(new DbUpdateException("duplicate key"));

        await _service.HandleWebhookAsync("body", "sig");
    }

    [Fact]
    public async Task Other_database_errors_are_not_hidden()
    {
        _gateway.Setup(g => g.ReadPaidCheckoutEvent("body", "sig")).Returns(Session(isPaid: true));
        _purchases.Setup(r => r.AddAsync(It.IsAny<Purchase>())).ThrowsAsync(new DbUpdateException("disk full"));

        await Assert.ThrowsAsync<DbUpdateException>(() => _service.HandleWebhookAsync("body", "sig"));
    }

    [Fact]
    public async Task Payment_for_a_template_deleted_meanwhile_is_logged_not_recorded()
    {
        _templates.Setup(r => r.GetByIdAsync(TemplateId)).ReturnsAsync((Template?)null);
        _gateway.Setup(g => g.ReadPaidCheckoutEvent("body", "sig")).Returns(Session(isPaid: true));

        await _service.HandleWebhookAsync("body", "sig");

        _purchases.Verify(r => r.AddAsync(It.IsAny<Purchase>()), Times.Never);
    }

    [Fact]
    public async Task Template_page_adds_the_board_facts_of_the_latest_version()
    {
        _templates.Setup(r => r.GetMarketplaceDetailsAsync(TemplateId, BuyerId))
            .ReturnsAsync(new MarketplaceTemplateDto { Id = TemplateId, Name = "Sensor board", AuthorName = "Ana P." });
        _versions.Setup(r => r.GetLatestAsync(TemplateId))
            .ReturnsAsync(new TemplateVersion { Name = "VERSION_1", BoardData = "data" });
        _boards.Setup(b => b.Deserialize("data")).Returns(new StoredBoardData
        {
            Board = new BoardSizeDto { Width = 50, Height = 40, Layers = 4 },
            PlacedComponents = [Helpers.Boards.Part("r1"), Helpers.Boards.Part("r2")],
        });

        var page = await _service.GetTemplateAsync(TemplateId, BuyerId);

        Assert.Equal((50d, 40d, 4, 2), (page.Width, page.Height, page.Layers, page.PartCount));
    }

    [Fact]
    public async Task Template_page_works_without_any_version()
    {
        _templates.Setup(r => r.GetMarketplaceDetailsAsync(TemplateId, BuyerId))
            .ReturnsAsync(new MarketplaceTemplateDto { Id = TemplateId, Name = "Sensor board", AuthorName = "Ana P." });

        var page = await _service.GetTemplateAsync(TemplateId, BuyerId);

        Assert.Null(page.PartCount);
    }

    [Fact]
    public async Task Template_page_of_a_hidden_template_does_not_exist()
    {
        await Assert.ThrowsAsync<TemplateDoesNotExistException>(() => _service.GetTemplateAsync(TemplateId, BuyerId));
    }
}
