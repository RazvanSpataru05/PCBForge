using Microsoft.EntityFrameworkCore;
using PCBForge.backend.Exceptions;
using PCBForge.backend.Models;
using PCBForge.backend.Models.DTOs;
using PCBForge.backend.Repositories;
using PCBForge.Tests.Helpers;

namespace PCBForge.Tests.Repositories;

public sealed class TemplateRepositoryTests : IDisposable
{
    private readonly TestDatabase _db = new();

    public void Dispose() => _db.Dispose();

    [Fact]
    public async Task Latest_list_shows_only_public_templates_newest_first()
    {
        using var ctx = _db.CreateContext();
        var owner = Seed.User(ctx);
        var start = new DateTime(2026, 11, 1, 0, 0, 0, DateTimeKind.Utc);
        Seed.Template(ctx, owner, "Old public", isPublic: true, createdAt: start);
        Seed.Template(ctx, owner, "Private", isPublic: false, createdAt: start.AddDays(2));
        Seed.Template(ctx, owner, "New public", isPublic: true, createdAt: start.AddDays(1));

        var list = await new TemplateRepository(ctx).GetLatestPublicAsync(10, null);

        Assert.Equal(["New public", "Old public"], list.Select(t => t.Name));
    }

    [Fact]
    public async Task Latest_list_respects_the_requested_count()
    {
        using var ctx = _db.CreateContext();
        var owner = Seed.User(ctx);
        for (var i = 0; i < 5; i++) Seed.Template(ctx, owner, $"Board {i}", isPublic: true);

        var list = await new TemplateRepository(ctx).GetLatestPublicAsync(3, null);

        Assert.Equal(3, list.Count);
    }

    [Fact]
    public async Task Latest_list_shows_the_author_as_first_name_and_last_initial()
    {
        using var ctx = _db.CreateContext();
        var owner = Seed.User(ctx, "Ioana", "Marinescu");
        Seed.Template(ctx, owner, isPublic: true, versions: 3);

        var item = Assert.Single(await new TemplateRepository(ctx).GetLatestPublicAsync(10, null));

        Assert.Equal("Ioana M.", item.AuthorName);
        Assert.Equal(3, item.VersionCount);
    }

    [Fact]
    public void Latest_list_does_not_expose_the_author_email()
    {
        Assert.DoesNotContain(typeof(PublicTemplateDto).GetProperties(), p => p.Name.Contains("Email"));
    }

    [Fact]
    public async Task Can_open_is_true_only_for_the_owner_and_buyers_with_a_successful_payment()
    {
        using var ctx = _db.CreateContext();
        var owner = Seed.User(ctx);
        var buyer = Seed.User(ctx);
        var pendingBuyer = Seed.User(ctx);
        var stranger = Seed.User(ctx);
        var template = Seed.Template(ctx, owner, isPublic: true);
        Seed.Purchase(ctx, buyer, template, "succeeded");
        Seed.Purchase(ctx, pendingBuyer, template, "pending");
        var repo = new TemplateRepository(ctx);

        async Task<bool> CanOpen(int? userId) => (await repo.GetLatestPublicAsync(10, userId)).Single().CanOpen;

        Assert.False(await CanOpen(null));
        Assert.True(await CanOpen(owner.Id));
        Assert.True(await CanOpen(buyer.Id));
        Assert.False(await CanOpen(pendingBuyer.Id));
        Assert.False(await CanOpen(stranger.Id));
    }

    [Fact]
    public async Task My_templates_lists_only_the_owners_templates_with_version_counts()
    {
        using var ctx = _db.CreateContext();
        var me = Seed.User(ctx);
        var other = Seed.User(ctx);
        Seed.Template(ctx, me, "Mine", versions: 2);
        Seed.Template(ctx, other, "Theirs");

        var item = Assert.Single(await new TemplateRepository(ctx).GetByOwnerIdAsync(me.Id));

        Assert.Equal("Mine", item.Name);
        Assert.Equal(2, item.VersionCount);
    }

    [Theory]
    [InlineData("LED Bar")]
    [InlineData("led bar")]
    [InlineData("LED BAR")]
    public async Task Template_name_check_ignores_case(string name)
    {
        using var ctx = _db.CreateContext();
        var owner = Seed.User(ctx);
        Seed.Template(ctx, owner, "LED Bar");

        Assert.True(await new TemplateRepository(ctx).ExistsByOwnerAndNameAsync(owner.Id, name));
    }

    [Fact]
    public async Task Two_owners_can_use_the_same_template_name()
    {
        using var ctx = _db.CreateContext();
        var owner = Seed.User(ctx);
        var other = Seed.User(ctx);
        Seed.Template(ctx, owner, "LED Bar");

        Assert.False(await new TemplateRepository(ctx).ExistsByOwnerAndNameAsync(other.Id, "LED Bar"));
    }

    [Fact]
    public async Task Name_check_can_skip_the_template_being_renamed()
    {
        using var ctx = _db.CreateContext();
        var owner = Seed.User(ctx);
        var template = Seed.Template(ctx, owner, "LED Bar");

        Assert.False(await new TemplateRepository(ctx).ExistsByOwnerAndNameAsync(owner.Id, "led bar", template.Id));
    }

    [Fact]
    public async Task Editing_details_of_another_users_template_is_treated_as_missing()
    {
        using var ctx = _db.CreateContext();
        var owner = Seed.User(ctx);
        var other = Seed.User(ctx);
        var template = Seed.Template(ctx, owner, "Original");

        await Assert.ThrowsAsync<TemplateDoesNotExistException>(() =>
            new TemplateRepository(ctx).UpdateDetailsAsync(template.Id, new EditTemplateDetailsDto { Name = "Hacked" }, other.Id));

        using var check = _db.CreateContext();
        Assert.Equal("Original", check.Templates.Single().Name);
    }

    [Fact]
    public async Task Deleting_a_template_removes_its_versions_and_prices_but_nothing_else()
    {
        using var ctx = _db.CreateContext();
        var owner = Seed.User(ctx);
        var doomed = Seed.Template(ctx, owner, "Doomed", versions: 3);
        var kept = Seed.Template(ctx, owner, "Kept", versions: 2);
        ctx.TemplatePrices.Add(new TemplatePrice { TemplateId = doomed.Id, Price = 9.99m, ValidFrom = DateTime.UtcNow });
        ctx.SaveChanges();

        using (var request = _db.CreateContext())
        {
            var repo = new TemplateRepository(request);
            await repo.DeleteAsync((await repo.GetByIdAsync(doomed.Id))!);
        }

        using var check = _db.CreateContext();
        Assert.Equal("Kept", check.Templates.Single().Name);
        Assert.Equal(2, check.TemplateVersions.Count());
        Assert.All(check.TemplateVersions, v => Assert.Equal(kept.Id, v.TemplateId));
        Assert.Empty(check.TemplatePrices);
    }

    [Fact]
    public async Task Database_refuses_to_delete_a_template_that_has_purchases()
    {
        using var ctx = _db.CreateContext();
        var owner = Seed.User(ctx);
        var buyer = Seed.User(ctx);
        var template = Seed.Template(ctx, owner);
        Seed.Purchase(ctx, buyer, template);

        using (var request = _db.CreateContext())
        {
            var repo = new TemplateRepository(request);
            var loaded = (await repo.GetByIdAsync(template.Id))!;
            await Assert.ThrowsAnyAsync<DbUpdateException>(() => repo.DeleteAsync(loaded));
        }

        using var check = _db.CreateContext();
        Assert.Single(check.Templates);
        Assert.Single(check.TemplateVersions);
    }

    [Fact]
    public async Task Admin_list_contains_every_template_with_owner_and_sale_status()
    {
        using var ctx = _db.CreateContext();
        var owner = Seed.User(ctx, "Mihai", "Dobre", "mihai@test.local");
        var buyer = Seed.User(ctx);
        var sold = Seed.Template(ctx, owner, "Sold one", isPublic: true);
        Seed.Template(ctx, owner, "Private one", isPublic: false);
        Seed.Purchase(ctx, buyer, sold, "pending");

        var list = await new TemplateRepository(ctx).GetAllForAdminAsync();

        Assert.Equal(2, list.Count);
        var soldItem = list.Single(t => t.Name == "Sold one");
        Assert.True(soldItem.IsSold);
        Assert.Equal("Mihai Dobre", soldItem.OwnerName);
        Assert.Equal("mihai@test.local", soldItem.OwnerEmail);
        Assert.False(list.Single(t => t.Name == "Private one").IsSold);
    }
}

public sealed class TemplateVersionRepositoryTests : IDisposable
{
    private readonly TestDatabase _db = new();

    public void Dispose() => _db.Dispose();

    [Fact]
    public async Task Highest_version_number_is_zero_when_there_are_no_versions()
    {
        using var ctx = _db.CreateContext();
        var template = Seed.Template(ctx, Seed.User(ctx), versions: 0);

        Assert.Equal(0, await new TemplateVersionRepository(ctx).GetMaxVersionNumberAsync(template.Id));
    }

    [Fact]
    public async Task Highest_version_number_counts_only_this_template()
    {
        using var ctx = _db.CreateContext();
        var owner = Seed.User(ctx);
        var template = Seed.Template(ctx, owner, versions: 2);
        Seed.Template(ctx, owner, versions: 7);

        Assert.Equal(2, await new TemplateVersionRepository(ctx).GetMaxVersionNumberAsync(template.Id));
    }

    [Fact]
    public async Task Version_name_check_ignores_case()
    {
        using var ctx = _db.CreateContext();
        var template = Seed.Template(ctx, Seed.User(ctx));

        Assert.True(await new TemplateVersionRepository(ctx).ExistsByNameAsync(template.Id, "version_1"));
    }

    [Fact]
    public async Task Version_cannot_be_loaded_through_another_template_id()
    {
        using var ctx = _db.CreateContext();
        var owner = Seed.User(ctx);
        var mine = Seed.Template(ctx, owner);
        var theirs = Seed.Template(ctx, Seed.User(ctx));
        var theirVersion = ctx.TemplateVersions.Single(v => v.TemplateId == theirs.Id);

        Assert.Null(await new TemplateVersionRepository(ctx).GetByIdAsync(mine.Id, theirVersion.Id));
    }

    [Fact]
    public async Task Versions_are_listed_in_order()
    {
        using var ctx = _db.CreateContext();
        var template = Seed.Template(ctx, Seed.User(ctx), versions: 3);

        var list = await new TemplateVersionRepository(ctx).GetByTemplateIdAsync(template.Id);

        Assert.Equal([1, 2, 3], list.Select(v => v.VersionNumber));
    }

    [Fact]
    public async Task Database_refuses_two_versions_with_the_same_number()
    {
        using var ctx = _db.CreateContext();
        var template = Seed.Template(ctx, Seed.User(ctx));

        await Assert.ThrowsAnyAsync<DbUpdateException>(() => new TemplateVersionRepository(ctx).AddAsync(
            new TemplateVersion { TemplateId = template.Id, VersionNumber = 1, Name = "Copy", BoardData = "{}" }));
    }
}

public sealed class PurchaseAndComponentRepositoryTests : IDisposable
{
    private readonly TestDatabase _db = new();

    public void Dispose() => _db.Dispose();

    [Theory]
    [InlineData("succeeded", true)]
    [InlineData("pending", false)]
    [InlineData("failed", false)]
    public async Task Template_counts_as_sold_only_after_a_successful_payment(string status, bool sold)
    {
        using var ctx = _db.CreateContext();
        var template = Seed.Template(ctx, Seed.User(ctx));
        var buyer = Seed.User(ctx);
        Seed.Purchase(ctx, buyer, template, status);
        var repo = new PurchaseRepository(ctx);

        Assert.Equal(sold, await repo.IsTemplateSoldAsync(template.Id));
        Assert.Equal(sold, await repo.HasUserPurchasedAsync(buyer.Id, template.Id));
        Assert.True(await repo.HasAnyForTemplateAsync(template.Id));
    }

    [Fact]
    public async Task Purchase_by_one_user_does_not_count_for_another()
    {
        using var ctx = _db.CreateContext();
        var template = Seed.Template(ctx, Seed.User(ctx));
        Seed.Purchase(ctx, Seed.User(ctx), template);

        Assert.False(await new PurchaseRepository(ctx).HasUserPurchasedAsync(Seed.User(ctx).Id, template.Id));
    }

    [Fact]
    public void Database_rejects_an_unknown_purchase_status()
    {
        using var ctx = _db.CreateContext();
        var template = Seed.Template(ctx, Seed.User(ctx));

        Assert.ThrowsAny<DbUpdateException>(() => Seed.Purchase(ctx, Seed.User(ctx), template, "refunded-ish"));
    }

    [Fact]
    public async Task Only_component_ids_that_exist_are_returned()
    {
        using var ctx = _db.CreateContext();
        var a = Seed.Component(ctx, "A");
        var b = Seed.Component(ctx, "B");

        var ids = await new ComponentRepository(ctx).GetExistingIdsAsync([a.Id, b.Id, 9999]);

        Assert.Equal(new[] { a.Id, b.Id }.Order(), ids.Order());
    }

    [Fact]
    public async Task Current_price_is_the_newest_one_that_is_not_in_the_future()
    {
        using var ctx = _db.CreateContext();
        var part = Seed.Component(ctx);
        var now = DateTime.UtcNow;
        ctx.ComponentPrices.AddRange(
            new ComponentPrice { ComponentId = part.Id, Price = 0.10m, ValidFrom = now.AddDays(-30) },
            new ComponentPrice { ComponentId = part.Id, Price = 0.12m, ValidFrom = now.AddDays(-1) },
            new ComponentPrice { ComponentId = part.Id, Price = 0.50m, ValidFrom = now.AddDays(10) });
        ctx.SaveChanges();

        var prices = await new ComponentRepository(ctx).GetCurrentPricesAsync();

        Assert.Equal(0.12m, prices[part.Id]);
    }

    [Fact]
    public async Task Component_without_a_price_is_left_out_of_the_price_list()
    {
        using var ctx = _db.CreateContext();
        var part = Seed.Component(ctx);

        var prices = await new ComponentRepository(ctx).GetCurrentPricesAsync();

        Assert.False(prices.ContainsKey(part.Id));
    }

    [Fact]
    public async Task User_lookup_by_email_includes_the_role()
    {
        using var ctx = _db.CreateContext();
        Seed.User(ctx, email: "ana@test.local", role: "admin");

        using var fresh = _db.CreateContext();
        var user = await new UserRepository(fresh).GetByEmailAsync("ana@test.local");

        Assert.Equal("admin", user!.Role.Name);
    }

    [Fact]
    public void Database_refuses_two_accounts_with_the_same_email()
    {
        using var ctx = _db.CreateContext();
        Seed.User(ctx, email: "same@test.local");

        Assert.ThrowsAny<DbUpdateException>(() => Seed.User(ctx, email: "same@test.local"));
    }
}
