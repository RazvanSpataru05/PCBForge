using Moq;
using PCBForge.backend.Exceptions;
using PCBForge.backend.Models;
using PCBForge.backend.Models.DTOs;
using PCBForge.backend.Repositories;
using PCBForge.backend.Services;
using PCBForge.Tests.Helpers;

namespace PCBForge.Tests.Services;

public class TemplateVersionServiceTests
{
    private const int OwnerId = 1;
    private const int BuyerId = 2;
    private const int StrangerId = 3;
    private const int TemplateId = 10;

    private readonly Mock<ITemplateRepository> _templates = new();
    private readonly Mock<ITemplateVersionRepository> _versions = new();
    private readonly Mock<IPurchaseRepository> _purchases = new();
    private readonly Mock<IBoardDataService> _boardData = new();
    private readonly Template _template;
    private readonly TemplateVersionService _service;

    public TemplateVersionServiceTests()
    {
        _template = new Template
        {
            Id = TemplateId,
            OwnerId = OwnerId,
            Name = "Sensor board",
            PreviewImagePath = "",
            UpdatedAt = new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc),
        };
        _templates.Setup(r => r.GetByIdAsync(TemplateId)).ReturnsAsync(_template);
        _purchases.Setup(r => r.HasUserPurchasedAsync(BuyerId, TemplateId)).ReturnsAsync(true);
        _boardData.Setup(b => b.ValidateAndSerializeAsync(It.IsAny<IBoardContent>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync("{\"board\":{}}");
        _service = new TemplateVersionService(_templates.Object, _versions.Object, _purchases.Object, _boardData.Object);
    }

    private void Sold() => _purchases.Setup(r => r.IsTemplateSoldAsync(TemplateId)).ReturnsAsync(true);

    private TemplateVersion Version(int id = 100, int number = 1) =>
        new() { Id = id, TemplateId = TemplateId, VersionNumber = number, Name = $"VERSION_{number}", BoardData = "{}" };

    private static CreateTemplateVersionDto NewVersion(string? name = null)
    {
        var board = Boards.Empty();
        return new CreateTemplateVersionDto { Name = name, Board = board.Board, PlacedComponents = [] };
    }

    [Fact]
    public async Task Owner_can_edit_an_unsold_template()
    {
        var result = await _service.GetAllAsync(TemplateId, OwnerId);

        Assert.True(result.CanEdit);
        Assert.True(result.IsOwner);
    }

    [Fact]
    public async Task Owner_can_no_longer_edit_once_the_template_is_sold()
    {
        Sold();

        var result = await _service.GetAllAsync(TemplateId, OwnerId);

        Assert.False(result.CanEdit);
        Assert.True(result.IsOwner);
    }

    [Fact]
    public async Task Buyer_can_read_versions_but_not_edit_them()
    {
        var result = await _service.GetAllAsync(TemplateId, BuyerId);

        Assert.False(result.CanEdit);
        Assert.False(result.IsOwner);
    }

    [Fact]
    public async Task User_who_did_not_buy_the_template_cannot_read_it()
    {
        await Assert.ThrowsAsync<TemplateOwnedByOtherUserException>(() => _service.GetAllAsync(TemplateId, StrangerId));
        _versions.Verify(r => r.GetByTemplateIdAsync(It.IsAny<int>()), Times.Never);
    }

    [Fact]
    public async Task Reading_a_missing_template_reports_that_it_does_not_exist()
    {
        await Assert.ThrowsAsync<TemplateDoesNotExistException>(() => _service.GetAllAsync(999, OwnerId));
    }

    [Fact]
    public async Task Opening_a_missing_version_reports_that_it_does_not_exist()
    {
        await Assert.ThrowsAsync<VersionDoesNotExistException>(() => _service.GetByIdAsync(TemplateId, 555, OwnerId));
    }

    [Fact]
    public async Task Opening_a_version_returns_its_board_content()
    {
        var version = Version(100, 3);
        _versions.Setup(r => r.GetByIdAsync(TemplateId, 100)).ReturnsAsync(version);
        var stored = new StoredBoardData
        {
            Board = new BoardSizeDto { Width = 80, Height = 50, Layers = 4 },
            PlacedComponents = [Boards.Part()],
            Vias = [Boards.Via()],
        };
        _boardData.Setup(b => b.Deserialize(version.BoardData)).Returns(stored);

        var result = await _service.GetByIdAsync(TemplateId, 100, OwnerId);

        Assert.Equal(3, result.VersionNumber);
        Assert.Equal("VERSION_3", result.Name);
        Assert.Equal(4, result.Board.Layers);
        Assert.Single(result.PlacedComponents);
        Assert.Single(result.Vias);
        Assert.True(result.CanEdit);
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    public async Task New_version_without_a_name_gets_the_next_default_name(string? name)
    {
        _versions.Setup(r => r.GetMaxVersionNumberAsync(TemplateId)).ReturnsAsync(4);
        TemplateVersion? added = null;
        _versions.Setup(r => r.AddAsync(It.IsAny<TemplateVersion>())).Callback<TemplateVersion>(v => added = v);

        await _service.CreateAsync(TemplateId, NewVersion(name), OwnerId);

        Assert.NotNull(added);
        Assert.Equal("VERSION_5", added.Name);
        Assert.Equal(5, added.VersionNumber);
    }

    [Fact]
    public async Task New_version_name_is_trimmed()
    {
        TemplateVersion? added = null;
        _versions.Setup(r => r.AddAsync(It.IsAny<TemplateVersion>())).Callback<TemplateVersion>(v => added = v);

        await _service.CreateAsync(TemplateId, NewVersion("  Rev B  "), OwnerId);

        Assert.Equal("Rev B", added!.Name);
    }

    [Fact]
    public async Task New_version_with_a_name_that_already_exists_is_rejected()
    {
        _versions.Setup(r => r.ExistsByNameAsync(TemplateId, "Rev B")).ReturnsAsync(true);

        await Assert.ThrowsAsync<InvalidTemplateException>(() => _service.CreateAsync(TemplateId, NewVersion("Rev B"), OwnerId));
        _versions.Verify(r => r.AddAsync(It.IsAny<TemplateVersion>()), Times.Never);
    }

    [Fact]
    public async Task Only_the_owner_can_add_a_version()
    {
        await Assert.ThrowsAsync<TemplateOwnedByOtherUserException>(() => _service.CreateAsync(TemplateId, NewVersion(), BuyerId));
        _versions.Verify(r => r.AddAsync(It.IsAny<TemplateVersion>()), Times.Never);
    }

    [Fact]
    public async Task New_version_is_still_allowed_after_the_template_is_sold()
    {
        Sold();

        await _service.CreateAsync(TemplateId, NewVersion(), OwnerId);

        _versions.Verify(r => r.AddAsync(It.IsAny<TemplateVersion>()), Times.Once);
    }

    [Fact]
    public async Task New_version_moves_the_template_updated_date_forward()
    {
        var before = _template.UpdatedAt;

        await _service.CreateAsync(TemplateId, NewVersion(), OwnerId);

        Assert.True(_template.UpdatedAt > before);
    }

    [Fact]
    public async Task New_version_stores_the_validated_board()
    {
        TemplateVersion? added = null;
        _versions.Setup(r => r.AddAsync(It.IsAny<TemplateVersion>())).Callback<TemplateVersion>(v => added = v);

        await _service.CreateAsync(TemplateId, NewVersion(), OwnerId);

        Assert.Equal("{\"board\":{}}", added!.BoardData);
    }

    [Fact]
    public async Task Overwriting_a_version_of_a_sold_template_is_blocked()
    {
        Sold();
        _versions.Setup(r => r.GetByIdAsync(TemplateId, 100)).ReturnsAsync(Version());

        await Assert.ThrowsAsync<TemplateLockedException>(() => _service.UpdateAsync(TemplateId, 100, Boards.Empty(), OwnerId));
        _versions.Verify(r => r.UpdateAsync(It.IsAny<TemplateVersion>()), Times.Never);
    }

    [Fact]
    public async Task Overwriting_a_version_replaces_its_board_and_touches_the_template()
    {
        var version = Version();
        var before = _template.UpdatedAt;
        _versions.Setup(r => r.GetByIdAsync(TemplateId, 100)).ReturnsAsync(version);

        await _service.UpdateAsync(TemplateId, 100, Boards.Empty(), OwnerId);

        Assert.Equal("{\"board\":{}}", version.BoardData);
        Assert.True(_template.UpdatedAt > before);
        _versions.Verify(r => r.UpdateAsync(version), Times.Once);
    }

    [Fact]
    public async Task Overwriting_a_missing_version_reports_that_it_does_not_exist()
    {
        await Assert.ThrowsAsync<VersionDoesNotExistException>(() => _service.UpdateAsync(TemplateId, 777, Boards.Empty(), OwnerId));
    }

    [Fact]
    public async Task Buyer_cannot_overwrite_a_version()
    {
        await Assert.ThrowsAsync<TemplateOwnedByOtherUserException>(() => _service.UpdateAsync(TemplateId, 100, Boards.Empty(), BuyerId));
    }

    [Fact]
    public async Task The_only_remaining_version_cannot_be_deleted()
    {
        _versions.Setup(r => r.GetByIdAsync(TemplateId, 100)).ReturnsAsync(Version());
        _versions.Setup(r => r.CountAsync(TemplateId)).ReturnsAsync(1);

        var ex = await Assert.ThrowsAsync<InvalidTemplateException>(() => _service.DeleteAsync(TemplateId, 100, OwnerId));
        Assert.Contains("at least one version", ex.Message);
        _versions.Verify(r => r.DeleteAsync(It.IsAny<TemplateVersion>()), Times.Never);
    }

    [Fact]
    public async Task A_version_can_be_deleted_while_others_remain()
    {
        var version = Version();
        _versions.Setup(r => r.GetByIdAsync(TemplateId, 100)).ReturnsAsync(version);
        _versions.Setup(r => r.CountAsync(TemplateId)).ReturnsAsync(2);

        await _service.DeleteAsync(TemplateId, 100, OwnerId);

        _versions.Verify(r => r.DeleteAsync(version), Times.Once);
    }

    [Fact]
    public async Task Deleting_a_version_of_a_sold_template_is_blocked()
    {
        Sold();
        _versions.Setup(r => r.CountAsync(TemplateId)).ReturnsAsync(3);

        await Assert.ThrowsAsync<TemplateLockedException>(() => _service.DeleteAsync(TemplateId, 100, OwnerId));
    }

    [Fact]
    public async Task Stranger_trying_to_delete_a_version_is_refused_before_anything_else_is_checked()
    {
        await Assert.ThrowsAsync<TemplateOwnedByOtherUserException>(() => _service.DeleteAsync(TemplateId, 100, StrangerId));
        _purchases.Verify(r => r.IsTemplateSoldAsync(It.IsAny<int>()), Times.Never);
        _versions.Verify(r => r.GetByIdAsync(It.IsAny<int>(), It.IsAny<int>()), Times.Never);
    }
}
