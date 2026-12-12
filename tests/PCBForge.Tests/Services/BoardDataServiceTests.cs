using Moq;
using PCBForge.backend.Exceptions;
using PCBForge.backend.Repositories;
using PCBForge.backend.Services;
using PCBForge.Tests.Helpers;

namespace PCBForge.Tests.Services;

public class BoardDataServiceTests
{
    private static readonly int[] KnownComponents = [1, 2, 3];
    private readonly Mock<IComponentRepository> _components = new();
    private readonly BoardDataService _service;

    public BoardDataServiceTests()
    {
        _components
            .Setup(r => r.GetExistingIdsAsync(It.IsAny<IEnumerable<int>>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync((IEnumerable<int> ids, CancellationToken _) => ids.Where(KnownComponents.Contains).ToList());
        _service = new BoardDataService(_components.Object);
    }

    [Fact]
    public async Task Empty_board_is_saved_with_format_version_and_camel_case_keys()
    {
        var json = await _service.ValidateAndSerializeAsync(Boards.Empty());

        Assert.Contains("\"version\":1", json);
        Assert.Contains("\"placedComponents\":[]", json);
    }

    [Fact]
    public async Task Fully_routed_board_survives_a_save_and_load_round_trip()
    {
        var board = Boards.Routed();

        var stored = _service.Deserialize(await _service.ValidateAndSerializeAsync(board));

        Assert.Equal(board.Board, stored.Board);
        Assert.Equal(board.PlacedComponents, stored.PlacedComponents);
        Assert.Equal(board.Vias, stored.Vias);
        Assert.Equal(board.Texts, stored.Texts);
        Assert.Equal(board.Traces.Count, stored.Traces.Count);
        Assert.Equal(board.Traces[0].Start, stored.Traces[0].Start);
        Assert.Equal(board.Traces[1].Points, stored.Traces[1].Points);
    }

    [Theory]
    [InlineData(1)]
    [InlineData(7)]
    [InlineData(-8)]
    [InlineData(89)]
    public async Task Part_rotation_that_is_not_a_multiple_of_15_is_rejected(int rotation)
    {
        var board = Boards.Empty() with { PlacedComponents = [Boards.Part(rotation: rotation)] };

        var ex = await Assert.ThrowsAsync<InvalidTemplateException>(() => _service.ValidateAndSerializeAsync(board));
        Assert.Contains("multiple of 15", ex.Message);
    }

    [Theory]
    [InlineData(-90)]
    [InlineData(-15)]
    [InlineData(0)]
    [InlineData(45)]
    [InlineData(90)]
    public async Task Part_rotation_in_steps_of_15_is_accepted(int rotation)
    {
        var board = Boards.Empty() with { PlacedComponents = [Boards.Part(rotation: rotation)] };

        await _service.ValidateAndSerializeAsync(board);
    }

    [Fact]
    public async Task Invalid_rotation_is_rejected_before_the_database_is_queried()
    {
        var board = Boards.Empty() with { PlacedComponents = [Boards.Part(rotation: 10)] };

        await Assert.ThrowsAsync<InvalidTemplateException>(() => _service.ValidateAndSerializeAsync(board));
        _components.Verify(r => r.GetExistingIdsAsync(It.IsAny<IEnumerable<int>>(), It.IsAny<CancellationToken>()), Times.Never);
    }

    [Fact]
    public async Task Two_parts_with_the_same_instance_id_are_rejected()
    {
        var board = Boards.Empty() with { PlacedComponents = [Boards.Part("r1"), Boards.Part("r1", 2)] };

        var ex = await Assert.ThrowsAsync<InvalidTemplateException>(() => _service.ValidateAndSerializeAsync(board));
        Assert.Contains("Duplicate instance", ex.Message);
    }

    [Fact]
    public async Task Unknown_component_ids_are_rejected_and_listed_in_the_message()
    {
        var board = Boards.Empty() with { PlacedComponents = [Boards.Part("r1", 1), Boards.Part("u1", 404), Boards.Part("u2", 500)] };

        var ex = await Assert.ThrowsAsync<InvalidTemplateException>(() => _service.ValidateAndSerializeAsync(board));
        Assert.Contains("404", ex.Message);
        Assert.Contains("500", ex.Message);
        Assert.DoesNotContain(" 1,", ex.Message);
    }

    [Fact]
    public async Task Component_lookup_asks_once_for_each_distinct_id()
    {
        var board = Boards.Empty() with { PlacedComponents = [Boards.Part("r1", 1), Boards.Part("r2", 1), Boards.Part("c1", 2)] };

        await _service.ValidateAndSerializeAsync(board);

        _components.Verify(r => r.GetExistingIdsAsync(
            It.Is<IEnumerable<int>>(ids => ids.OrderBy(i => i).SequenceEqual(new[] { 1, 2 })),
            It.IsAny<CancellationToken>()), Times.Once);
    }

    [Theory]
    [InlineData(1)]
    [InlineData(3)]
    [InlineData(6)]
    public async Task Only_2_or_4_copper_layers_are_allowed(int layers)
    {
        var ex = await Assert.ThrowsAsync<InvalidTemplateException>(() => _service.ValidateAndSerializeAsync(Boards.Empty(layers)));
        Assert.Contains("2 or 4", ex.Message);
    }

    [Theory]
    [InlineData("in1")]
    [InlineData("in2")]
    public async Task Inner_layer_trace_is_rejected_on_a_2_layer_board(string layer)
    {
        var board = Boards.Empty() with { Traces = [Boards.Trace(layer: layer)] };

        await Assert.ThrowsAsync<InvalidTemplateException>(() => _service.ValidateAndSerializeAsync(board));
    }

    [Theory]
    [InlineData("in1")]
    [InlineData("in2")]
    public async Task Inner_layer_trace_is_accepted_on_a_4_layer_board(string layer)
    {
        var board = Boards.Empty(4) with { Traces = [Boards.Trace(layer: layer)] };

        await _service.ValidateAndSerializeAsync(board);
    }

    [Fact]
    public async Task Via_that_starts_and_ends_on_the_same_layer_is_rejected()
    {
        var board = Boards.Empty() with { Vias = [Boards.Via(from: "top", to: "top")] };

        await Assert.ThrowsAsync<InvalidTemplateException>(() => _service.ValidateAndSerializeAsync(board));
    }

    [Fact]
    public async Task Via_to_an_inner_layer_is_rejected_on_a_2_layer_board()
    {
        var board = Boards.Empty() with { Vias = [Boards.Via(from: "top", to: "in2")] };

        await Assert.ThrowsAsync<InvalidTemplateException>(() => _service.ValidateAndSerializeAsync(board));
    }

    [Fact]
    public async Task Buried_via_between_inner_layers_is_accepted_on_a_4_layer_board()
    {
        var board = Boards.Empty(4) with { Vias = [Boards.Via(from: "in1", to: "in2")] };

        await _service.ValidateAndSerializeAsync(board);
    }

    [Theory]
    [InlineData(0.6, 0.6)]
    [InlineData(0.6, 0.8)]
    public async Task Via_drill_that_is_not_smaller_than_the_pad_is_rejected(double diameter, double drill)
    {
        var board = Boards.Empty() with { Vias = [Boards.Via(diameter: diameter, drill: drill)] };

        var ex = await Assert.ThrowsAsync<InvalidTemplateException>(() => _service.ValidateAndSerializeAsync(board));
        Assert.Contains("drill", ex.Message);
    }

    [Fact]
    public async Task Text_rotation_that_is_not_a_multiple_of_15_is_rejected()
    {
        var board = Boards.Empty() with { Texts = [Boards.Text(rotation: 10)] };

        await Assert.ThrowsAsync<InvalidTemplateException>(() => _service.ValidateAndSerializeAsync(board));
    }

    [Fact]
    public async Task Trace_and_via_sharing_an_id_are_rejected()
    {
        var board = Boards.Empty() with { Traces = [Boards.Trace("same")], Vias = [Boards.Via("same")] };

        var ex = await Assert.ThrowsAsync<InvalidTemplateException>(() => _service.ValidateAndSerializeAsync(board));
        Assert.Contains("Duplicate IDs", ex.Message);
    }

    [Fact]
    public async Task Trace_connected_to_a_part_that_is_not_on_the_board_is_rejected()
    {
        var board = Boards.Empty() with { Traces = [Boards.Trace(start: Boards.PadAnchor("ghost"))] };

        await Assert.ThrowsAsync<InvalidTemplateException>(() => _service.ValidateAndSerializeAsync(board));
    }

    [Fact]
    public async Task Pad_anchor_without_a_pad_number_is_rejected()
    {
        var board = Boards.Empty() with
        {
            PlacedComponents = [Boards.Part("r1")],
            Traces = [Boards.Trace(start: Boards.PadAnchor("r1", null))],
        };

        await Assert.ThrowsAsync<InvalidTemplateException>(() => _service.ValidateAndSerializeAsync(board));
    }

    [Fact]
    public async Task Trace_connected_to_a_missing_via_is_rejected()
    {
        var board = Boards.Empty() with { Traces = [Boards.Trace(end: Boards.ViaAnchor("missing"))] };

        await Assert.ThrowsAsync<InvalidTemplateException>(() => _service.ValidateAndSerializeAsync(board));
    }

    [Fact]
    public async Task Trace_connected_to_a_missing_trace_is_rejected()
    {
        var board = Boards.Empty() with { Traces = [Boards.Trace("t1", end: Boards.TraceAnchor("t9"))] };

        await Assert.ThrowsAsync<InvalidTemplateException>(() => _service.ValidateAndSerializeAsync(board));
    }

    [Fact]
    public async Task Anchor_of_an_unknown_type_is_rejected()
    {
        var board = Boards.Empty() with { Traces = [Boards.Trace(start: new() { Type = "hole", Id = "h1" })] };

        await Assert.ThrowsAsync<InvalidTemplateException>(() => _service.ValidateAndSerializeAsync(board));
    }

    [Fact]
    public async Task Trace_with_free_ends_is_accepted()
    {
        var board = Boards.Empty() with { Traces = [Boards.Trace(start: null, end: null)] };

        await _service.ValidateAndSerializeAsync(board);
    }

    [Fact]
    public void Corrupted_board_data_raises_a_clear_error()
    {
        var ex = Assert.Throws<InvalidOperationException>(() => _service.Deserialize("null"));
        Assert.Contains("corrupted", ex.Message);
    }
}
