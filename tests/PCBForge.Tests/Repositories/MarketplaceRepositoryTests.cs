using PCBForge.backend.Models;
using PCBForge.backend.Repositories;
using PCBForge.Tests.Helpers;

namespace PCBForge.Tests.Repositories;

public sealed class MarketplaceRepositoryTests : IDisposable
{
    private readonly TestDatabase _db = new();

    public void Dispose() => _db.Dispose();

    private static void Price(PCBForge.backend.Data.AppDbContext ctx, Template template, decimal price, DateTime validFrom)
    {
        ctx.TemplatePrices.Add(new TemplatePrice { TemplateId = template.Id, Price = price, ValidFrom = validFrom });
        ctx.SaveChanges();
    }

    [Fact]
    public async Task Current_price_is_the_newest_one()
    {
        using var ctx = _db.CreateContext();
        var template = Seed.Template(ctx, Seed.User(ctx));
        var start = new DateTime(2026, 12, 1, 0, 0, 0, DateTimeKind.Utc);
        Price(ctx, template, 3m, start);
        Price(ctx, template, 9m, start.AddDays(2));
        Price(ctx, template, 5m, start.AddDays(1));

        Assert.Equal(9m, await new TemplateRepository(ctx).GetCurrentPriceAsync(template.Id));
    }

    [Fact]
    public async Task Template_without_prices_has_no_current_price()
    {
        using var ctx = _db.CreateContext();
        var template = Seed.Template(ctx, Seed.User(ctx));

        Assert.Null(await new TemplateRepository(ctx).GetCurrentPriceAsync(template.Id));
    }

    [Fact]
    public async Task Adding_a_price_keeps_the_history()
    {
        using var ctx = _db.CreateContext();
        var template = Seed.Template(ctx, Seed.User(ctx));
        Price(ctx, template, 3m, DateTime.UtcNow.AddDays(-1));

        await new TemplateRepository(ctx).AddPriceAsync(template.Id, 6m);

        Assert.Equal([3m, 6m], ctx.TemplatePrices.Where(p => p.TemplateId == template.Id).OrderBy(p => p.Id).Select(p => p.Price).ToList());
        Assert.Equal(6m, await new TemplateRepository(ctx).GetCurrentPriceAsync(template.Id));
    }

    [Fact]
    public async Task Latest_list_shows_prices_and_who_can_open_what()
    {
        using var ctx = _db.CreateContext();
        var owner = Seed.User(ctx);
        var viewer = Seed.User(ctx);
        var paid = Seed.Template(ctx, owner, "Paid", isPublic: true);
        var free = Seed.Template(ctx, owner, "Free", isPublic: true);
        var bought = Seed.Template(ctx, owner, "Bought", isPublic: true);
        var unpriced = Seed.Template(ctx, owner, "Unpriced", isPublic: true);
        Price(ctx, paid, 4m, DateTime.UtcNow);
        Price(ctx, free, 0m, DateTime.UtcNow);
        Price(ctx, bought, 7m, DateTime.UtcNow);
        Seed.Purchase(ctx, viewer, bought);

        var list = (await new TemplateRepository(ctx).GetLatestPublicAsync(10, viewer.Id)).ToDictionary(t => t.Name);

        Assert.Equal((4m, false, false), (list["Paid"].Price, list["Paid"].CanOpen, list["Paid"].IsOwner));
        Assert.Equal((0m, true), (list["Free"].Price, list["Free"].CanOpen));
        Assert.Equal((7m, true), (list["Bought"].Price, list["Bought"].CanOpen));
        Assert.Equal(((decimal?)null, false), (list["Unpriced"].Price, list["Unpriced"].CanOpen));
    }

    [Fact]
    public async Task Owner_sees_their_templates_as_their_own()
    {
        using var ctx = _db.CreateContext();
        var owner = Seed.User(ctx);
        var template = Seed.Template(ctx, owner, "Mine", isPublic: true);
        Price(ctx, template, 4m, DateTime.UtcNow);

        var item = Assert.Single(await new TemplateRepository(ctx).GetLatestPublicAsync(10, owner.Id));

        Assert.True(item.IsOwner);
        Assert.True(item.CanOpen);
    }

    [Fact]
    public async Task Visitors_who_are_not_logged_in_cannot_open_even_free_templates()
    {
        using var ctx = _db.CreateContext();
        var template = Seed.Template(ctx, Seed.User(ctx), "Free", isPublic: true);
        Price(ctx, template, 0m, DateTime.UtcNow);

        var item = Assert.Single(await new TemplateRepository(ctx).GetLatestPublicAsync(10, null));

        Assert.False(item.CanOpen);
        Assert.Equal(0m, item.Price);
    }

    [Fact]
    public async Task Pending_or_failed_purchases_do_not_open_a_template()
    {
        using var ctx = _db.CreateContext();
        var owner = Seed.User(ctx);
        var viewer = Seed.User(ctx);
        var template = Seed.Template(ctx, owner, "Paid", isPublic: true);
        Price(ctx, template, 4m, DateTime.UtcNow);
        Seed.Purchase(ctx, viewer, template, status: "failed");

        var item = Assert.Single(await new TemplateRepository(ctx).GetLatestPublicAsync(10, viewer.Id));

        Assert.False(item.CanOpen);
    }

    [Fact]
    public async Task Owner_list_shows_the_current_price()
    {
        using var ctx = _db.CreateContext();
        var owner = Seed.User(ctx);
        var template = Seed.Template(ctx, owner);
        Price(ctx, template, 2m, DateTime.UtcNow.AddDays(-1));
        Price(ctx, template, 8.5m, DateTime.UtcNow);

        var item = Assert.Single(await new TemplateRepository(ctx).GetByOwnerIdAsync(owner.Id));

        Assert.Equal(8.5m, item.Price);
    }

    [Fact]
    public async Task Marketplace_page_of_a_private_template_is_hidden_from_others_but_not_from_the_owner()
    {
        using var ctx = _db.CreateContext();
        var owner = Seed.User(ctx);
        var template = Seed.Template(ctx, owner, isPublic: false);
        var repo = new TemplateRepository(ctx);

        Assert.Null(await repo.GetMarketplaceDetailsAsync(template.Id, Seed.User(ctx).Id));
        Assert.True((await repo.GetMarketplaceDetailsAsync(template.Id, owner.Id))!.IsOwner);
    }

    [Fact]
    public async Task Marketplace_page_shows_price_author_and_purchase_state()
    {
        using var ctx = _db.CreateContext();
        var owner = Seed.User(ctx, "Ana", "Popescu");
        var buyer = Seed.User(ctx);
        var template = Seed.Template(ctx, owner, "Sensor board", isPublic: true, versions: 3);
        Price(ctx, template, 12m, DateTime.UtcNow);
        Seed.Purchase(ctx, buyer, template);
        var repo = new TemplateRepository(ctx);

        var forBuyer = await repo.GetMarketplaceDetailsAsync(template.Id, buyer.Id);
        var forStranger = await repo.GetMarketplaceDetailsAsync(template.Id, Seed.User(ctx).Id);

        Assert.Equal(("Ana P.", 3, 12m, true, true), (forBuyer!.AuthorName, forBuyer.VersionCount, forBuyer.Price, forBuyer.IsPurchased, forBuyer.CanOpen));
        Assert.Equal((false, false), (forStranger!.IsPurchased, forStranger.CanOpen));
    }

    [Fact]
    public async Task Free_public_template_can_be_opened_from_the_marketplace_page()
    {
        using var ctx = _db.CreateContext();
        var template = Seed.Template(ctx, Seed.User(ctx), isPublic: true);
        Price(ctx, template, 0m, DateTime.UtcNow);

        var page = await new TemplateRepository(ctx).GetMarketplaceDetailsAsync(template.Id, Seed.User(ctx).Id);

        Assert.True(page!.CanOpen);
    }

    [Fact]
    public async Task Purchases_are_found_by_payment_reference()
    {
        using var ctx = _db.CreateContext();
        var purchase = Seed.Purchase(ctx, Seed.User(ctx), Seed.Template(ctx, Seed.User(ctx)));
        var repo = new PurchaseRepository(ctx);

        Assert.True(await repo.ExistsByReferenceAsync(purchase.PaymentReference));
        Assert.False(await repo.ExistsByReferenceAsync("cs_test_other"));
    }

    [Fact]
    public async Task Purchased_list_has_only_the_users_successful_purchases_newest_first()
    {
        using var ctx = _db.CreateContext();
        var owner = Seed.User(ctx, "Ana", "Popescu");
        var buyer = Seed.User(ctx);
        var older = Seed.Template(ctx, owner, "Older");
        var newer = Seed.Template(ctx, owner, "Newer");
        var failed = Seed.Template(ctx, owner, "Failed");
        var someoneElses = Seed.Template(ctx, owner, "Someone else");
        var repo = new PurchaseRepository(ctx);
        await repo.AddAsync(new Purchase { UserId = buyer.Id, TemplateId = older.Id, PricePaid = 3m, PaymentReference = "cs_1", Status = "succeeded", PurchasedAt = DateTime.UtcNow.AddDays(-2) });
        await repo.AddAsync(new Purchase { UserId = buyer.Id, TemplateId = newer.Id, PricePaid = 9.99m, PaymentReference = "cs_2", Status = "succeeded", PurchasedAt = DateTime.UtcNow });
        Seed.Purchase(ctx, buyer, failed, status: "failed");
        Seed.Purchase(ctx, Seed.User(ctx), someoneElses);

        var list = await repo.GetSucceededByUserAsync(buyer.Id);

        Assert.Equal(["Newer", "Older"], list.Select(p => p.Name));
        Assert.Equal((9.99m, "Ana P.", 1), (list[0].PricePaid, list[0].AuthorName, list[0].VersionCount));
    }
}
