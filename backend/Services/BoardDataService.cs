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

        private readonly IComponentRepository _componentRepository;

        public BoardDataService(IComponentRepository componentRepository)
        {
            _componentRepository = componentRepository;
        }

        public async Task<string> ValidateAndSerializeAsync(BoardSizeDto board, 
            List<PlacedComponentDto> placed, CancellationToken ct = default)
        {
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

            var data = new StoredBoardData
            {
                Version = CurrentFormatVersion,
                Board = board,
                PlacedComponents = placed
            };

            return JsonSerializer.Serialize(data, JsonOptions);
        }

        public StoredBoardData Deserialize(string boardData)
        {
            return JsonSerializer.Deserialize<StoredBoardData>(boardData, JsonOptions)
                ?? throw new InvalidOperationException("Template board data is corrupted.");
        }
    }
}
