using System.ComponentModel.DataAnnotations;
using PCBForge.backend.Models.DTOs;
using PCBForge.Tests.Helpers;

namespace PCBForge.Tests.Validation;

public class DtoValidationTests
{
    private static List<string> Errors(object dto)
    {
        var results = new List<ValidationResult>();
        Validator.TryValidateObject(dto, new ValidationContext(dto), results, validateAllProperties: true);
        return results.SelectMany(r => r.MemberNames).ToList();
    }

    [Theory]
    [InlineData(10, 10)]
    [InlineData(500, 1)]
    public void Board_size_inside_the_limits_is_valid(double width, double height)
    {
        Assert.Empty(Errors(new BoardSizeDto { Width = width, Height = height }));
    }

    [Theory]
    [InlineData(0, 40, "Width")]
    [InlineData(501, 40, "Width")]
    [InlineData(60, -1, "Height")]
    [InlineData(60, 1000, "Height")]
    public void Board_size_outside_1_to_500_mm_is_invalid(double width, double height, string field)
    {
        Assert.Contains(field, Errors(new BoardSizeDto { Width = width, Height = height }));
    }

    [Theory]
    [InlineData(1)]
    [InlineData(5)]
    public void Layer_count_outside_2_to_4_is_invalid(int layers)
    {
        Assert.Contains("Layers", Errors(new BoardSizeDto { Width = 10, Height = 10, Layers = layers }));
    }

    [Theory]
    [InlineData(120)]
    [InlineData(-91)]
    public void Part_rotation_beyond_90_degrees_is_invalid(int rotation)
    {
        Assert.Contains("Rotation", Errors(Boards.Part(rotation: rotation)));
    }

    [Fact]
    public void Part_far_outside_the_working_area_is_invalid()
    {
        Assert.Contains("X", Errors(Boards.Part() with { X = 5000 }));
    }

    [Fact]
    public void Part_without_an_instance_id_is_invalid()
    {
        Assert.Contains("InstanceId", Errors(Boards.Part(instanceId: "")));
    }

    [Theory]
    [InlineData("inner")]
    [InlineData("TOP")]
    [InlineData("top; drop table")]
    public void Trace_layer_must_be_one_of_the_known_layer_names(string layer)
    {
        Assert.Contains("Layer", Errors(Boards.Trace(layer: layer)));
    }

    [Theory]
    [InlineData(0.05)]
    [InlineData(2.5)]
    public void Trace_width_outside_0_1_to_2_mm_is_invalid(double width)
    {
        Assert.Contains("Width", Errors(Boards.Trace() with { Width = width }));
    }

    [Fact]
    public void Trace_with_a_single_point_is_invalid()
    {
        Assert.Contains("Points", Errors(Boards.Trace() with { Points = [new PointDto()] }));
    }

    [Fact]
    public void Via_with_an_impossible_drill_size_is_invalid()
    {
        Assert.Contains("Drill", Errors(Boards.Via(drill: 3)));
    }

    [Fact]
    public void Text_longer_than_64_characters_is_invalid()
    {
        Assert.Contains("Content", Errors(Boards.Text() with { Content = new string('A', 65) }));
    }

    [Fact]
    public void Anchor_type_must_be_pad_via_or_trace()
    {
        Assert.Contains("Type", Errors(new AnchorDto { Type = "hole" }));
    }

    [Theory]
    [InlineData("")]
    [InlineData(null)]
    public void Template_name_is_required(string? name)
    {
        var dto = new EditTemplateDetailsDto { Name = name! };

        Assert.Contains("Name", Errors(dto));
    }

    [Fact]
    public void Template_description_longer_than_2000_characters_is_invalid()
    {
        Assert.Contains("Description", Errors(new EditTemplateDetailsDto { Name = "Ok", Description = new string('x', 2001) }));
    }

    [Fact]
    public void Avatar_crop_of_size_zero_is_invalid()
    {
        Assert.Contains("Size", Errors(new AvatarCropDto { Size = 0 }));
    }

    [Fact]
    public void Board_with_more_than_100_texts_is_invalid()
    {
        var dto = Boards.Empty() with { Texts = Enumerable.Range(0, 101).Select(i => Boards.Text($"x{i}")).ToList() };

        Assert.Contains("Texts", Errors(dto));
    }
}
