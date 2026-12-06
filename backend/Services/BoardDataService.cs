using PCBForge.backend.Exceptions;
using PCBForge.backend.Models.DTOs;
using PCBForge.backend.Repositories;
using System.Text.Json;

namespace PCBForge.backend.Services
{
    public class BoardDataService : IBoardDataService
    {
        private const int RotationStep = 15;
        private const int CurrentFormatVersion = 1;
        private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);
        private static readonly string[] TwoLayerStack = ["top", "bottom"];
        private static readonly string[] FourLayerStack = ["top", "in1", "in2", "bottom"];

        private readonly IComponentRepository _componentRepository;

        public BoardDataService(IComponentRepository componentRepository)
        {
            _componentRepository = componentRepository;
        }

        public async Task<string> ValidateAndSerializeAsync(IBoardContent content,
            CancellationToken ct = default)
        {
            var placed = content.PlacedComponents;

            if (placed.Any(p => p.Rotation % RotationStep != 0))
            {
                throw new InvalidTemplateException($"Rotation must be a multiple of {RotationStep}.");
            }

            if (placed.Select(p => p.InstanceId).Distinct().Count() != placed.Count)
            {
                throw new InvalidTemplateException("Duplicate instance IDs in placed components.");
            }

            var requestedIds = placed.Select(p => p.ComponentId).Distinct().ToList();
            var existingIds = await _componentRepository.GetExistingIdsAsync(requestedIds, ct);
            var missing = requestedIds.Except(existingIds).ToList();

            if (missing.Count > 0)
            {
                throw new InvalidTemplateException($"Unknown component IDs: {string.Join(", ", missing)}");
            }

            ValidateRouting(content);

            var data = new StoredBoardData
            {
                Version = CurrentFormatVersion,
                Board = content.Board,
                PlacedComponents = placed,
                Traces = content.Traces,
                Vias = content.Vias,
                Texts = content.Texts,
            };

            return JsonSerializer.Serialize(data, JsonOptions);
        }

        private static void ValidateRouting(IBoardContent content)
        {
            var layers = content.Board.Layers switch
            {
                2 => TwoLayerStack,
                4 => FourLayerStack,
                _ => throw new InvalidTemplateException("A board must have 2 or 4 copper layers.")
            };

            if (content.Traces.Any(t => !layers.Contains(t.Layer)))
            {
                throw new InvalidTemplateException("A trace is on a layer this board does not have");
            }

            if (content.Vias.Any(v => v.From == v.To || !layers.Contains(v.From) || !layers.Contains(v.To)))
            {
                throw new InvalidTemplateException("A via must join two different layers of this board.");
            }

            if (content.Vias.Any(v => v.Drill >= v.Diameter))
            {
                throw new InvalidTemplateException("A via drill must be smaller than its pad.");
            }

            if (content.Texts.Any(t => t.Rotation % RotationStep != 0))
            {
                throw new InvalidTemplateException($"Text rotations must be a multiple of {RotationStep}.");
            }

            var ids = content.Traces.Select(t => t.Id)
                .Concat(content.Vias.Select(v => v.Id))
                .Concat(content.Texts.Select(t => t.Id))
                .ToList();

            if (ids.Distinct().Count() != ids.Count)
            {
                throw new InvalidTemplateException("Duplicate IDs in traces, vias or texts.");
            }

            var partIds = content.PlacedComponents.Select(p => p.InstanceId).ToHashSet();
            var viaIds = content.Vias.Select(v => v.Id).ToHashSet();
            var traceIds = content.Traces.Select(t => t.Id).ToHashSet();

            var anchors = content.Traces.SelectMany(t => new[] { t.Start, t.End }).OfType<AnchorDto>();
            foreach (var anchor in anchors)
            {
                var exists = anchor.Type switch
                {
                    "pad" => anchor.Part != null && anchor.Pad != null && partIds.Contains(anchor.Part),
                    "via" => anchor.Id != null && viaIds.Contains(anchor.Id),
                    "trace" => anchor.Id != null && traceIds.Contains(anchor.Id),
                    _ => false
                };

                if (!exists)
                {
                    throw new InvalidTemplateException("A trace is connected to something that does not exist.");
                }
            }
        }

        public StoredBoardData Deserialize(string boardData)
        {
            return JsonSerializer.Deserialize<StoredBoardData>(boardData, JsonOptions)
                ?? throw new InvalidOperationException("Template board data is corrupted.");
        }
    }
}
