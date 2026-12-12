using Microsoft.AspNetCore.Http;
using Moq;
using PCBForge.backend.Exceptions;
using PCBForge.backend.Models;
using PCBForge.backend.Models.DTOs;
using PCBForge.backend.Repositories;
using PCBForge.backend.Services;

namespace PCBForge.Tests.Services;

public class AuthServiceTests
{
    private readonly Mock<IPasswordService> _passwords = new();
    private readonly Mock<IUserRepository> _users = new();
    private readonly Mock<IRoleRepository> _roles = new();
    private readonly AuthService _service;

    public AuthServiceTests()
    {
        _passwords.Setup(p => p.Hash(It.IsAny<string>())).Returns((string p) => $"hashed:{p}");
        _passwords.Setup(p => p.Verify(It.IsAny<string>(), It.IsAny<string>())).Returns((string p, string h) => h == $"hashed:{p}");
        _roles.Setup(r => r.GetByNameAsync("user")).ReturnsAsync(new Role { Id = 7, Name = "user" });
        _service = new AuthService(_passwords.Object, _users.Object, _roles.Object);
    }

    private static RegisterDto Register(string email = "Ana.Pop@Example.com") => new("Ana", "Pop", email, "Secret1!");

    private static User Existing(string email = "ana.pop@example.com") => new()
    {
        Id = 5,
        FirstName = "Ana",
        LastName = "Pop",
        Email = email,
        PasswordHash = "hashed:Secret1!",
    };

    [Fact]
    public async Task Register_rejects_an_email_that_is_already_used_regardless_of_case()
    {
        _users.Setup(r => r.GetByEmailAsync("ana.pop@example.com")).ReturnsAsync(Existing());

        await Assert.ThrowsAsync<EmailAlreadyExistsException>(() => _service.RegisterAsync(Register("ANA.POP@example.com")));
        _users.Verify(r => r.AddAsync(It.IsAny<User>()), Times.Never);
    }

    [Fact]
    public async Task Register_stores_a_hash_instead_of_the_password()
    {
        User? added = null;
        _users.Setup(r => r.AddAsync(It.IsAny<User>())).Callback<User>(u => added = u);

        await _service.RegisterAsync(Register());

        Assert.Equal("hashed:Secret1!", added!.PasswordHash);
        Assert.NotEqual("Secret1!", added.PasswordHash);
    }

    [Fact]
    public async Task Register_saves_the_email_in_lower_case_with_the_default_user_role()
    {
        User? added = null;
        _users.Setup(r => r.AddAsync(It.IsAny<User>())).Callback<User>(u => added = u);

        await _service.RegisterAsync(Register());

        Assert.Equal("ana.pop@example.com", added!.Email);
        Assert.Equal(7, added.RoleId);
    }

    [Fact]
    public async Task Register_fails_clearly_when_the_user_role_is_missing_from_the_database()
    {
        _roles.Setup(r => r.GetByNameAsync("user")).ReturnsAsync((Role?)null);

        var ex = await Assert.ThrowsAsync<InvalidOperationException>(() => _service.RegisterAsync(Register()));
        Assert.Contains("user", ex.Message);
    }

    [Fact]
    public async Task Login_with_an_unknown_email_fails()
    {
        await Assert.ThrowsAsync<InvalidCredentialsException>(() => _service.LoginAsync(new LoginDto("nobody@example.com", "Secret1!")));
    }

    [Fact]
    public async Task Login_with_a_wrong_password_fails_with_the_same_message_as_an_unknown_email()
    {
        _users.Setup(r => r.GetByEmailAsync("ana.pop@example.com")).ReturnsAsync(Existing());

        var wrongPassword = await Assert.ThrowsAsync<InvalidCredentialsException>(() =>
            _service.LoginAsync(new LoginDto("ana.pop@example.com", "Wrong1!")));
        var unknownEmail = await Assert.ThrowsAsync<InvalidCredentialsException>(() =>
            _service.LoginAsync(new LoginDto("nobody@example.com", "Secret1!")));

        Assert.Equal(unknownEmail.Message, wrongPassword.Message);
    }

    [Fact]
    public async Task Login_ignores_case_and_surrounding_spaces_in_the_email()
    {
        _users.Setup(r => r.GetByEmailAsync("ana.pop@example.com")).ReturnsAsync(Existing());

        var user = await _service.LoginAsync(new LoginDto("  Ana.Pop@EXAMPLE.com ", "Secret1!"));

        Assert.Equal(5, user.Id);
    }
}

public class PasswordServiceTests
{
    private readonly PasswordService _service = new();

    [Fact]
    public void Correct_password_verifies_against_its_hash()
    {
        var hash = _service.Hash("Secret1!");

        Assert.True(_service.Verify("Secret1!", hash));
    }

    [Fact]
    public void Wrong_password_does_not_verify()
    {
        var hash = _service.Hash("Secret1!");

        Assert.False(_service.Verify("secret1!", hash));
    }

    [Fact]
    public void Same_password_gets_a_different_hash_each_time_because_of_the_salt()
    {
        Assert.NotEqual(_service.Hash("Secret1!"), _service.Hash("Secret1!"));
    }

    [Fact]
    public void Hash_uses_bcrypt_with_work_factor_12_and_does_not_contain_the_password()
    {
        var hash = _service.Hash("Secret1!");

        Assert.StartsWith("$2", hash);
        Assert.Contains("$12$", hash);
        Assert.DoesNotContain("Secret1!", hash);
    }
}

public class ProfileServiceTests
{
    private readonly Mock<IUserRepository> _users = new();
    private readonly Mock<IImageService> _images = new();
    private readonly User _user;
    private readonly ProfileService _service;

    public ProfileServiceTests()
    {
        _user = new User
        {
            Id = 3,
            FirstName = "Ana",
            LastName = "Pop",
            Email = "ana@example.com",
            PasswordHash = "hash",
            AvatarPath = "avatars/old.png",
            Role = new Role { Name = "admin" },
        };
        _users.Setup(r => r.GetByIdAsync(3)).ReturnsAsync(_user);
        _service = new ProfileService(_users.Object, _images.Object);
    }

    [Fact]
    public async Task Profile_contains_the_role_name_and_no_password_hash()
    {
        var profile = await _service.GetAsync(3);

        Assert.Equal("admin", profile.Role);
        Assert.Equal("avatars/old.png", profile.AvatarPath);
        Assert.DoesNotContain(typeof(UserResponseDto).GetProperties(), p => p.Name.Contains("Password"));
    }

    [Fact]
    public async Task Profile_of_a_deleted_user_reports_that_the_user_does_not_exist()
    {
        await Assert.ThrowsAsync<UserDoesNotExistException>(() => _service.GetAsync(99));
    }

    [Fact]
    public async Task New_avatar_replaces_the_old_one_and_the_old_file_is_deleted_afterwards()
    {
        var calls = new List<string>();
        _images.Setup(i => i.SaveAvatarAsync(It.IsAny<IFormFile>(), It.IsAny<AvatarCropDto>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync("avatars/new.png");
        _users.Setup(r => r.UpdateAsync(It.IsAny<User>())).Callback<User>(u => calls.Add($"update:{u.AvatarPath}")).Returns(Task.CompletedTask);
        _images.Setup(i => i.Delete(It.IsAny<string?>())).Callback<string?>(p => calls.Add($"delete:{p}"));

        var path = await _service.UpdateAvatarAsync(3, Mock.Of<IFormFile>(), new AvatarCropDto { Size = 100 });

        Assert.Equal("avatars/new.png", path);
        Assert.Equal(["update:avatars/new.png", "delete:avatars/old.png"], calls);
    }

    [Fact]
    public async Task Removing_an_avatar_that_does_not_exist_changes_nothing()
    {
        _user.AvatarPath = null;

        await _service.RemoveAvatarAsync(3);

        _users.Verify(r => r.UpdateAsync(It.IsAny<User>()), Times.Never);
        _images.Verify(i => i.Delete(It.IsAny<string?>()), Times.Never);
    }
}

public class CreateTemplateServiceTests
{
    private readonly Mock<ITemplateRepository> _templates = new();
    private readonly Mock<IBoardDataService> _boardData = new();
    private readonly CreateTemplateService _service;

    public CreateTemplateServiceTests()
    {
        _boardData.Setup(b => b.ValidateAndSerializeAsync(It.IsAny<IBoardContent>(), It.IsAny<CancellationToken>())).ReturnsAsync("{}");
        _service = new CreateTemplateService(_templates.Object, _boardData.Object);
    }

    private static CreateTemplateDto Dto(string name = "LED bar", string? description = null) => new()
    {
        Name = name,
        Description = description,
        Board = new BoardSizeDto { Width = 50, Height = 30 },
        PlacedComponents = [],
    };

    [Fact]
    public async Task Blank_name_is_rejected()
    {
        await Assert.ThrowsAsync<InvalidTemplateException>(() => _service.CreateAsync(Dto("   "), 1));
    }

    [Fact]
    public async Task Name_already_used_by_the_same_owner_is_rejected()
    {
        _templates.Setup(r => r.ExistsByOwnerAndNameAsync(1, "LED bar", null)).ReturnsAsync(true);

        await Assert.ThrowsAsync<InvalidTemplateException>(() => _service.CreateAsync(Dto(), 1));
        _templates.Verify(r => r.AddAsync(It.IsAny<Template>()), Times.Never);
    }

    [Fact]
    public async Task New_template_starts_private_with_version_1()
    {
        Template? added = null;
        _templates.Setup(r => r.AddAsync(It.IsAny<Template>())).Callback<Template>(t => added = t);

        await _service.CreateAsync(Dto("  LED bar  ", "  "), 1);

        Assert.NotNull(added);
        Assert.Equal("LED bar", added.Name);
        Assert.Null(added.Description);
        Assert.False(added.IsPublic);
        Assert.Equal(1, added.OwnerId);
        var version = Assert.Single(added.Versions);
        Assert.Equal("VERSION_1", version.Name);
        Assert.Equal(1, version.VersionNumber);
        Assert.Equal("{}", version.BoardData);
    }

    [Fact]
    public async Task Invalid_board_stops_the_template_from_being_created()
    {
        _boardData.Setup(b => b.ValidateAndSerializeAsync(It.IsAny<IBoardContent>(), It.IsAny<CancellationToken>()))
            .ThrowsAsync(new InvalidTemplateException("bad board"));

        await Assert.ThrowsAsync<InvalidTemplateException>(() => _service.CreateAsync(Dto(), 1));
        _templates.Verify(r => r.AddAsync(It.IsAny<Template>()), Times.Never);
    }
}

public class GetTemplateServiceTests
{
    [Theory]
    [InlineData(-5, 1)]
    [InlineData(0, 1)]
    [InlineData(10, 10)]
    [InlineData(24, 24)]
    [InlineData(1000, 24)]
    public async Task Latest_templates_count_is_kept_between_1_and_24(int requested, int expected)
    {
        var templates = new Mock<ITemplateRepository>();
        var service = new GetTemplateService(templates.Object);

        await service.GetLatestPublicAsync(requested, null);

        templates.Verify(r => r.GetLatestPublicAsync(expected, null), Times.Once);
    }
}
