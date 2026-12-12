using System.Globalization;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using PCBForge.backend.Data;
using PCBForge.backend.Models;

namespace PCBForge.Tests.Helpers;

public sealed class TestDatabase : IDisposable
{
    public SqliteConnection Connection { get; }

    public TestDatabase()
    {
        Connection = Open();
        using var context = CreateContext();
        context.Database.EnsureCreated();
    }

    public static SqliteConnection Open()
    {
        var connection = new SqliteConnection("DataSource=:memory:");
        connection.Open();
        connection.CreateFunction("now", () =>
            DateTime.UtcNow.ToString("yyyy-MM-dd HH:mm:ss.FFFFFFF", CultureInfo.InvariantCulture));
        return connection;
    }

    public static void Configure(DbContextOptionsBuilder options, SqliteConnection connection)
    {
        options.UseSqlite(connection).UseSnakeCaseNamingConvention();
    }

    public AppDbContext CreateContext()
    {
        var options = new DbContextOptionsBuilder<AppDbContext>();
        Configure(options, Connection);
        return new AppDbContext(options.Options);
    }

    public void Dispose() => Connection.Dispose();
}

public static class Seed
{
    public static Role Role(AppDbContext db, string name)
    {
        var role = db.Roles.FirstOrDefault(r => r.Name == name);
        if (role != null) return role;
        role = new Role { Name = name };
        db.Roles.Add(role);
        db.SaveChanges();
        return role;
    }

    public static User User(AppDbContext db, string firstName = "Ana", string lastName = "Popescu",
        string? email = null, string role = "user")
    {
        var user = new User
        {
            FirstName = firstName,
            LastName = lastName,
            Email = email ?? $"{Guid.NewGuid():N}@test.local",
            PasswordHash = "hash",
            RoleId = Role(db, role).Id,
        };
        db.Users.Add(user);
        db.SaveChanges();
        return user;
    }

    public static Template Template(AppDbContext db, User owner, string? name = null, bool isPublic = false,
        DateTime? createdAt = null, int versions = 1)
    {
        var created = createdAt ?? DateTime.UtcNow;
        var template = new Template
        {
            OwnerId = owner.Id,
            Name = name ?? $"Board {Guid.NewGuid():N}"[..20],
            PreviewImagePath = "previews/preview.jpg",
            IsPublic = isPublic,
            CreatedAt = created,
            UpdatedAt = created,
        };
        for (var i = 1; i <= versions; i++)
        {
            template.Versions.Add(new TemplateVersion
            {
                VersionNumber = i,
                Name = $"VERSION_{i}",
                BoardData = "{}",
                CreatedAt = created.AddMinutes(i),
            });
        }
        db.Templates.Add(template);
        db.SaveChanges();
        return template;
    }

    public static Purchase Purchase(AppDbContext db, User buyer, Template template, string status = "succeeded")
    {
        var purchase = new Purchase
        {
            UserId = buyer.Id,
            TemplateId = template.Id,
            PricePaid = 5m,
            PaymentReference = Guid.NewGuid().ToString("N"),
            Status = status,
            PurchasedAt = DateTime.UtcNow,
        };
        db.Purchases.Add(purchase);
        db.SaveChanges();
        return purchase;
    }

    public static Component Component(AppDbContext db, string name = "10k Resistor 0603", string type = "Resistor")
    {
        var componentType = db.ComponentTypes.FirstOrDefault(t => t.Name == type);
        if (componentType == null)
        {
            componentType = new ComponentType { Name = type };
            db.ComponentTypes.Add(componentType);
            db.SaveChanges();
        }
        var component = new Component { Name = name, Footprint = "0603", TypeId = componentType.Id };
        db.Components.Add(component);
        db.SaveChanges();
        return component;
    }
}
