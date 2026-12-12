using PCBForge.backend.Models.DTOs;

namespace PCBForge.Tests.Helpers;

public static class Boards
{
    public static UpdateTemplateDto Empty(int layers = 2) => new()
    {
        Board = new BoardSizeDto { Width = 60, Height = 40, Layers = layers },
        PlacedComponents = [],
        Traces = [],
        Vias = [],
        Texts = [],
    };

    public static PlacedComponentDto Part(string instanceId = "r1", int componentId = 1, int rotation = 0) => new()
    {
        InstanceId = instanceId,
        ComponentId = componentId,
        X = 10,
        Y = 10,
        Rotation = rotation,
    };

    public static TraceDto Trace(string id = "t1", string layer = "top", AnchorDto? start = null, AnchorDto? end = null) => new()
    {
        Id = id,
        Layer = layer,
        Width = 0.25,
        Points = [new PointDto { X = 0, Y = 0 }, new PointDto { X = 5, Y = 0 }],
        Start = start,
        End = end,
    };

    public static ViaDto Via(string id = "v1", string from = "top", string to = "bottom",
        double diameter = 0.6, double drill = 0.3) => new()
    {
        Id = id,
        X = 5,
        Y = 0,
        From = from,
        To = to,
        Diameter = diameter,
        Drill = drill,
    };

    public static BoardTextDto Text(string id = "x1", double rotation = 0) => new()
    {
        Id = id,
        Content = "V1.0",
        X = 2,
        Y = 2,
        Rotation = rotation,
        Size = 1,
        Side = "top",
    };

    public static AnchorDto PadAnchor(string part = "r1", int? pad = 0) => new() { Type = "pad", Part = part, Pad = pad };

    public static AnchorDto ViaAnchor(string id = "v1") => new() { Type = "via", Id = id };

    public static AnchorDto TraceAnchor(string id = "t1") => new() { Type = "trace", Id = id };

    public static UpdateTemplateDto Routed() => Empty() with
    {
        PlacedComponents = [Part("r1", 1), Part("c1", 2)],
        Traces =
        [
            Trace("t1", "top", PadAnchor("r1", 0), ViaAnchor("v1")),
            Trace("t2", "bottom", ViaAnchor("v1"), PadAnchor("c1", 1)),
            Trace("t3", "bottom", TraceAnchor("t2"), null),
        ],
        Vias = [Via("v1")],
        Texts = [Text("x1")],
    };
}
