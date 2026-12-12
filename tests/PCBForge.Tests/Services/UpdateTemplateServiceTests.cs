using Microsoft.AspNetCore.Http;
using Moq;
using PCBForge.backend.Exceptions;
using PCBForge.backend.Models;
using PCBForge.backend.Models.DTOs;
using PCBForge.backend.Repositories;
using PCBForge.backend.Services;

namespace PCBForge.Tests.Services;

public class UpdateTemplateServiceTests
{
    private const int OwnerId = 1;
    private const int OtherId = 2;
    private const int TemplateId = 10;

    private readonly Mock<ITemplateRepository> _templates = new();
    private readonly Mock<IPurchaseRepository> _purchases = new();
    private readonly Mock<IImageService> _images = new();
    private readonly Template _template;
    private readonly UpdateTemplateService _service;

    public UpdateTemplateServiceTests()
    {
        _template = new Template
        {
            Id = TemplateId,
            OwnerId = OwnerId,
            Name = "Sensor board",
            PreviewImagePath = "previews/old.jpg",
            IsPublic = false,
        };
        _templates.Setup(r => r.GetByIdAsync(TemplateId)).ReturnsAsync(_template);
        _service = new UpdateTemplateService(_templates.Object, _purchases.Object, _images.Object);
    }

    [Theory]
    [InlineData("")]
    [InlineData("    ")]
    public async Task Blank_template_name_is_rejected(string name)
    {
        await Assert.ThrowsAsync<InvalidTemplateException>(() =>
            _service.UpdateDetailsAsync(TemplateId, new EditTemplateDetailsDto { Name = name }, OwnerId));
        _templates.Verify(r => r.UpdateDetailsAsync(It.IsAny<int>(), It.IsAny<EditTemplateDetailsDto>(), It.IsAny<int>()), Times.Never);
    }

    [Fact]
    public async Task Name_is_trimmed_and_a_blank_description_is_stored_as_empty()
    {
        await _service.UpdateDetailsAsync(TemplateId, new EditTemplateDetailsDto { Name = "  LED bar  ", Description = "   " }, OwnerId);

        _templates.Verify(r => r.UpdateDetailsAsync(TemplateId,
            It.Is<EditTemplateDetailsDto>(d => d.Name == "LED bar" && d.Description == null), OwnerId), Times.Once);
    }

    [Fact]
    public async Task Renaming_to_a_name_the_owner_already_uses_is_rejected()
    {
        _templates.Setup(r => r.ExistsByOwnerAndNameAsync(OwnerId, "LED bar", TemplateId)).ReturnsAsync(true);

        var ex = await Assert.ThrowsAsync<InvalidTemplateException>(() =>
            _service.UpdateDetailsAsync(TemplateId, new EditTemplateDetailsDto { Name = "LED bar" }, OwnerId));
        Assert.Contains("already have", ex.Message);
    }

    [Fact]
    public async Task Renaming_checks_duplicates_without_counting_the_template_itself()
    {
        await _service.UpdateDetailsAsync(TemplateId, new EditTemplateDetailsDto { Name = "Sensor board" }, OwnerId);

        _templates.Verify(r => r.ExistsByOwnerAndNameAsync(OwnerId, "Sensor board", TemplateId), Times.Once);
    }

    [Fact]
    public async Task Only_the_owner_can_upload_a_preview()
    {
        await Assert.ThrowsAsync<TemplateOwnedByOtherUserException>(() =>
            _service.UpdatePreviewAsync(TemplateId, Mock.Of<IFormFile>(), OtherId));
        _images.Verify(i => i.SaveTemplatePreviewAsync(It.IsAny<IFormFile>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Uploading_a_preview_for_a_missing_template_is_rejected()
    {
        await Assert.ThrowsAsync<TemplateDoesNotExistException>(() =>
            _service.UpdatePreviewAsync(999, Mock.Of<IFormFile>(), OwnerId));
    }

    [Fact]
    public async Task Old_preview_file_is_deleted_only_after_the_new_path_is_saved()
    {
        var calls = new List<string>();
        _images.Setup(i => i.SaveTemplatePreviewAsync(It.IsAny<IFormFile>(), It.IsAny<CancellationToken>()))
            .Callback(() => calls.Add("save-file")).ReturnsAsync("previews/new.jpg");
        _templates.Setup(r => r.UpdateAsync(It.IsAny<Template>()))
            .Callback<Template>(t => calls.Add($"update-db:{t.PreviewImagePath}")).Returns(Task.CompletedTask);
        _images.Setup(i => i.Delete(It.IsAny<string?>())).Callback<string?>(p => calls.Add($"delete:{p}"));

        var path = await _service.UpdatePreviewAsync(TemplateId, Mock.Of<IFormFile>(), OwnerId);

        Assert.Equal("previews/new.jpg", path);
        Assert.Equal(["save-file", "update-db:previews/new.jpg", "delete:previews/old.jpg"], calls);
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task Owner_can_change_visibility(bool isPublic)
    {
        _template.IsPublic = !isPublic;

        await _service.SetVisibilityAsync(TemplateId, isPublic, 5m, OwnerId);

        Assert.Equal(isPublic, _template.IsPublic);
        _templates.Verify(r => r.UpdateAsync(_template), Times.Once);
    }

    [Fact]
    public async Task Another_user_cannot_change_visibility()
    {
        await Assert.ThrowsAsync<TemplateOwnedByOtherUserException>(() => _service.SetVisibilityAsync(TemplateId, true, 5m, OtherId));
        Assert.False(_template.IsPublic);
    }

    [Fact]
    public async Task Changing_visibility_of_a_missing_template_is_rejected()
    {
        await Assert.ThrowsAsync<TemplateDoesNotExistException>(() => _service.SetVisibilityAsync(999, true, 5m, OwnerId));
    }

    [Fact]
    public async Task Deleting_a_missing_template_is_rejected()
    {
        await Assert.ThrowsAsync<TemplateDoesNotExistException>(() => _service.DeleteAsync(999, OwnerId));
    }

    [Fact]
    public async Task Another_user_cannot_delete_the_template()
    {
        await Assert.ThrowsAsync<TemplateOwnedByOtherUserException>(() => _service.DeleteAsync(TemplateId, OtherId));
        _templates.Verify(r => r.DeleteAsync(It.IsAny<Template>()), Times.Never);
    }

    [Fact]
    public async Task Template_with_any_purchase_cannot_be_deleted_and_keeps_its_preview()
    {
        _purchases.Setup(r => r.HasAnyForTemplateAsync(TemplateId)).ReturnsAsync(true);

        await Assert.ThrowsAsync<TemplateLockedException>(() => _service.DeleteAsync(TemplateId, OwnerId));
        _templates.Verify(r => r.DeleteAsync(It.IsAny<Template>()), Times.Never);
        _images.Verify(i => i.Delete(It.IsAny<string?>()), Times.Never);
    }

    [Fact]
    public async Task Deleting_a_template_removes_it_and_then_its_preview_file()
    {
        var calls = new List<string>();
        _templates.Setup(r => r.DeleteAsync(_template)).Callback(() => calls.Add("delete-db")).Returns(Task.CompletedTask);
        _images.Setup(i => i.Delete(It.IsAny<string?>())).Callback<string?>(p => calls.Add($"delete-file:{p}"));

        await _service.DeleteAsync(TemplateId, OwnerId);

        Assert.Equal(["delete-db", "delete-file:previews/old.jpg"], calls);
    }

    [Fact]
    public async Task Preview_file_is_kept_when_the_database_delete_fails()
    {
        _templates.Setup(r => r.DeleteAsync(_template)).ThrowsAsync(new InvalidOperationException("db down"));

        await Assert.ThrowsAsync<InvalidOperationException>(() => _service.DeleteAsync(TemplateId, OwnerId));
        _images.Verify(i => i.Delete(It.IsAny<string?>()), Times.Never);
    }
}

public class TemplatePriceServiceTests
{
    private const int OwnerId = 1;
    private const int TemplateId = 10;

    private readonly Mock<ITemplateRepository> _templates = new();
    private readonly Template _template = new()
    {
        Id = TemplateId,
        OwnerId = OwnerId,
        Name = "Sensor board",
        PreviewImagePath = "previews/old.jpg",
        IsPublic = false,
    };
    private readonly UpdateTemplateService _service;

    public TemplatePriceServiceTests()
    {
        _templates.Setup(r => r.GetByIdAsync(TemplateId)).ReturnsAsync(_template);
        _service = new UpdateTemplateService(_templates.Object, new Mock<IPurchaseRepository>().Object, new Mock<IImageService>().Object);
    }

    [Theory]
    [InlineData("0.30")]
    [InlineData("20.01")]
    [InlineData("1.234")]
    [InlineData("-2")]
    public async Task Invalid_price_is_rejected_and_nothing_changes(string price)
    {
        var ex = await Assert.ThrowsAsync<InvalidTemplateException>(() =>
            _service.SetVisibilityAsync(TemplateId, true, decimal.Parse(price, System.Globalization.CultureInfo.InvariantCulture), OwnerId));

        Assert.Contains("0.50", ex.Message);
        Assert.False(_template.IsPublic);
        _templates.Verify(r => r.AddPriceAsync(It.IsAny<int>(), It.IsAny<decimal>()), Times.Never);
        _templates.Verify(r => r.UpdateAsync(It.IsAny<Template>()), Times.Never);
    }

    [Theory]
    [InlineData(true)]
    [InlineData(false)]
    public async Task Owner_changing_visibility_takes_over_from_the_admin_hide(bool isPublic)
    {
        _templates.Setup(r => r.GetCurrentPriceAsync(TemplateId)).ReturnsAsync(5m);
        _template.HiddenByAdmin = true;

        await _service.SetVisibilityAsync(TemplateId, isPublic, null, OwnerId);

        Assert.Equal(isPublic, _template.IsPublic);
        Assert.False(_template.HiddenByAdmin);
    }

    [Fact]
    public async Task Template_without_a_price_cannot_become_public()
    {
        await Assert.ThrowsAsync<InvalidTemplateException>(() => _service.SetVisibilityAsync(TemplateId, true, null, OwnerId));

        Assert.False(_template.IsPublic);
    }

    [Fact]
    public async Task Template_with_an_earlier_price_can_become_public_without_sending_it_again()
    {
        _templates.Setup(r => r.GetCurrentPriceAsync(TemplateId)).ReturnsAsync(4m);

        await _service.SetVisibilityAsync(TemplateId, true, null, OwnerId);

        Assert.True(_template.IsPublic);
        _templates.Verify(r => r.AddPriceAsync(It.IsAny<int>(), It.IsAny<decimal>()), Times.Never);
    }

    [Fact]
    public async Task Private_template_does_not_need_a_price()
    {
        await _service.SetVisibilityAsync(TemplateId, false, null, OwnerId);

        _templates.Verify(r => r.UpdateAsync(_template), Times.Once);
    }

    [Fact]
    public async Task New_price_is_stored_as_a_new_row()
    {
        _templates.Setup(r => r.GetCurrentPriceAsync(TemplateId)).ReturnsAsync(4m);

        await _service.SetVisibilityAsync(TemplateId, true, 7.5m, OwnerId);

        _templates.Verify(r => r.AddPriceAsync(TemplateId, 7.5m), Times.Once);
    }

    [Fact]
    public async Task Same_price_is_not_stored_twice()
    {
        _templates.Setup(r => r.GetCurrentPriceAsync(TemplateId)).ReturnsAsync(4m);

        await _service.SetVisibilityAsync(TemplateId, true, 4.00m, OwnerId);

        _templates.Verify(r => r.AddPriceAsync(It.IsAny<int>(), It.IsAny<decimal>()), Times.Never);
    }

    [Fact]
    public async Task Free_is_a_valid_price()
    {
        await _service.SetVisibilityAsync(TemplateId, true, 0m, OwnerId);

        Assert.True(_template.IsPublic);
        _templates.Verify(r => r.AddPriceAsync(TemplateId, 0m), Times.Once);
    }
}
