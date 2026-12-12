using Moq;
using PCBForge.backend.Exceptions;
using PCBForge.backend.Models;
using PCBForge.backend.Models.DTOs;
using PCBForge.backend.Repositories;
using PCBForge.backend.Services;

namespace PCBForge.Tests.Services;

public class AdminServiceTests
{
    private const int AdminId = 1;
    private const int UserId = 2;
    private const int TemplateId = 10;

    private readonly Mock<IUserRepository> _users = new();
    private readonly Mock<ITemplateRepository> _templates = new();
    private readonly Mock<IPurchaseRepository> _purchases = new();
    private readonly Mock<IImageService> _images = new();
    private readonly Template _template;
    private readonly AdminService _service;

    public AdminServiceTests()
    {
        _users.Setup(r => r.GetByIdAsync(AdminId)).ReturnsAsync(UserWithRole(AdminId, "admin"));
        _users.Setup(r => r.GetByIdAsync(UserId)).ReturnsAsync(UserWithRole(UserId, "user"));
        _template = new Template { Id = TemplateId, OwnerId = UserId, Name = "Someone's board", PreviewImagePath = "previews/a.jpg", IsPublic = true };
        _templates.Setup(r => r.GetByIdAsync(TemplateId)).ReturnsAsync(_template);
        _service = new AdminService(_users.Object, _templates.Object, _purchases.Object, _images.Object);
    }

    private static User UserWithRole(int id, string role) => new()
    {
        Id = id,
        FirstName = "Test",
        LastName = "User",
        Email = $"{id}@test.local",
        PasswordHash = "hash",
        Role = new Role { Name = role },
    };

    public static TheoryData<int> NonAdmins => new() { UserId, 404 };

    [Theory]
    [MemberData(nameof(NonAdmins))]
    public async Task Non_admin_cannot_list_all_templates(int userId)
    {
        await Assert.ThrowsAsync<NotAdminException>(() => _service.GetTemplatesAsync(userId));
        _templates.Verify(r => r.GetAllForAdminAsync(), Times.Never);
    }

    [Theory]
    [MemberData(nameof(NonAdmins))]
    public async Task Non_admin_cannot_delete_through_the_admin_service(int userId)
    {
        await Assert.ThrowsAsync<NotAdminException>(() => _service.DeleteTemplateAsync(TemplateId, userId));
        _templates.Verify(r => r.DeleteAsync(It.IsAny<Template>()), Times.Never);
    }

    [Theory]
    [MemberData(nameof(NonAdmins))]
    public async Task Non_admin_cannot_hide_through_the_admin_service(int userId)
    {
        await Assert.ThrowsAsync<NotAdminException>(() => _service.HideTemplateAsync(TemplateId, userId));
        Assert.True(_template.IsPublic);
    }

    [Fact]
    public async Task Admin_gets_the_full_template_list()
    {
        var list = new List<AdminTemplateDto> { new() { Id = 1, Name = "A" }, new() { Id = 2, Name = "B" } };
        _templates.Setup(r => r.GetAllForAdminAsync()).ReturnsAsync(list);

        var result = await _service.GetTemplatesAsync(AdminId);

        Assert.Same(list, result);
    }

    [Fact]
    public async Task Admin_can_delete_another_users_unsold_template()
    {
        await _service.DeleteTemplateAsync(TemplateId, AdminId);

        _templates.Verify(r => r.DeleteAsync(_template), Times.Once);
        _images.Verify(i => i.Delete("previews/a.jpg"), Times.Once);
    }

    [Fact]
    public async Task Admin_cannot_delete_a_sold_template()
    {
        _purchases.Setup(r => r.HasAnyForTemplateAsync(TemplateId)).ReturnsAsync(true);

        var ex = await Assert.ThrowsAsync<TemplateLockedException>(() => _service.DeleteTemplateAsync(TemplateId, AdminId));
        Assert.Contains("hidden", ex.Message);
        _templates.Verify(r => r.DeleteAsync(It.IsAny<Template>()), Times.Never);
    }

    [Fact]
    public async Task Admin_deleting_a_missing_template_gets_not_found()
    {
        await Assert.ThrowsAsync<TemplateDoesNotExistException>(() => _service.DeleteTemplateAsync(999, AdminId));
    }

    [Fact]
    public async Task Admin_hiding_a_template_makes_it_private()
    {
        await _service.HideTemplateAsync(TemplateId, AdminId);

        Assert.False(_template.IsPublic);
        _templates.Verify(r => r.UpdateAsync(_template), Times.Once);
    }

    [Fact]
    public async Task Admin_can_hide_a_sold_template()
    {
        _purchases.Setup(r => r.HasAnyForTemplateAsync(TemplateId)).ReturnsAsync(true);

        await _service.HideTemplateAsync(TemplateId, AdminId);

        Assert.False(_template.IsPublic);
    }

    [Fact]
    public async Task Admin_hiding_a_public_template_marks_it_as_hidden_by_admin()
    {
        await _service.HideTemplateAsync(TemplateId, AdminId);

        Assert.True(_template.HiddenByAdmin);
    }

    [Fact]
    public async Task Admin_hiding_a_template_the_owner_kept_private_changes_nothing()
    {
        _template.IsPublic = false;

        await _service.HideTemplateAsync(TemplateId, AdminId);

        Assert.False(_template.HiddenByAdmin);
        _templates.Verify(r => r.UpdateAsync(It.IsAny<Template>()), Times.Never);
    }

    [Fact]
    public async Task Admin_can_unhide_a_template_they_hid()
    {
        _templates.Setup(r => r.GetCurrentPriceAsync(TemplateId)).ReturnsAsync(5m);
        await _service.HideTemplateAsync(TemplateId, AdminId);

        await _service.UnhideTemplateAsync(TemplateId, AdminId);

        Assert.True(_template.IsPublic);
        Assert.False(_template.HiddenByAdmin);
        _templates.Verify(r => r.UpdateAsync(_template), Times.Exactly(2));
    }

    [Fact]
    public async Task Admin_can_unhide_a_free_template()
    {
        _templates.Setup(r => r.GetCurrentPriceAsync(TemplateId)).ReturnsAsync(0m);
        _template.IsPublic = false;
        _template.HiddenByAdmin = true;

        await _service.UnhideTemplateAsync(TemplateId, AdminId);

        Assert.True(_template.IsPublic);
    }

    [Fact]
    public async Task Admin_cannot_publish_a_template_the_owner_kept_private()
    {
        _templates.Setup(r => r.GetCurrentPriceAsync(TemplateId)).ReturnsAsync(5m);
        _template.IsPublic = false;

        await Assert.ThrowsAsync<InvalidTemplateException>(() => _service.UnhideTemplateAsync(TemplateId, AdminId));

        Assert.False(_template.IsPublic);
        _templates.Verify(r => r.UpdateAsync(It.IsAny<Template>()), Times.Never);
    }

    [Fact]
    public async Task Admin_cannot_unhide_a_template_without_a_price()
    {
        _template.IsPublic = false;
        _template.HiddenByAdmin = true;

        var ex = await Assert.ThrowsAsync<InvalidTemplateException>(() => _service.UnhideTemplateAsync(TemplateId, AdminId));

        Assert.Contains("price", ex.Message);
        Assert.False(_template.IsPublic);
        Assert.True(_template.HiddenByAdmin);
    }

    [Fact]
    public async Task Admin_unhiding_a_missing_template_gets_not_found()
    {
        await Assert.ThrowsAsync<TemplateDoesNotExistException>(() => _service.UnhideTemplateAsync(999, AdminId));
    }

    [Theory]
    [MemberData(nameof(NonAdmins))]
    public async Task Non_admin_cannot_unhide_through_the_admin_service(int userId)
    {
        _template.IsPublic = false;
        _template.HiddenByAdmin = true;

        await Assert.ThrowsAsync<NotAdminException>(() => _service.UnhideTemplateAsync(TemplateId, userId));

        Assert.False(_template.IsPublic);
    }

    [Fact]
    public async Task Admin_role_is_read_from_the_database_on_every_call()
    {
        await _service.GetTemplatesAsync(AdminId);
        await _service.HideTemplateAsync(TemplateId, AdminId);

        _users.Verify(r => r.GetByIdAsync(AdminId), Times.Exactly(2));
    }
}
