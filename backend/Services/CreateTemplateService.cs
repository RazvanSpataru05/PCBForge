using Microsoft.EntityFrameworkCore.Diagnostics;
using PCBForge.backend.Data;
using PCBForge.backend.Exceptions;
using PCBForge.backend.Models;
using PCBForge.backend.Models.DTOs;
using PCBForge.backend.Repositories;
using System.Text.Json;

namespace PCBForge.backend.Services
{
    public class CreateTemplateService : ICreateTemplateService
    {
        private const int RotationStep = 15;
        private readonly ITemplateRepository _templateRepository;
        private readonly IComponentRepository _componentRepository;

        public CreateTemplateService(
            ITemplateRepository templateRepository,
            IComponentRepository componentRepository
            )
        {
            _templateRepository = templateRepository;
            _componentRepository = componentRepository;
        }

        public async Task<int> CreateAsync(CreateTemplateDto dto, int userId, CancellationToken ct = default)
        {
            var name = dto.Name.Trim();
            if (name.Length == 0)
            {
                throw new InvalidTemplateException("Template name is required");
            }

            var exists = await _templateRepository.ExistsByOwnerAndNameAsync(userId, name);

            if (exists)
            {
                throw new InvalidTemplateException($"Template with name {name} already exists.");
            }

            var placed = dto.PlacedComponents;

            if (placed.Any(p => p.Rotation % RotationStep != 0))
            {
                throw new InvalidTemplateException($"Rotation must be a multiple of {RotationStep}");
            }

            if (placed.Select(p => p.InstanceId).Distinct().Count() != placed.Count)
            {
                throw new InvalidTemplateException("Duplicate instance ids in placed components");
            }

            var requestedIds = placed.Select(p => p.ComponentId).Distinct().ToList();
            var existingIds = await _componentRepository.GetExistingIdsAsync(requestedIds, ct);
            var missing = requestedIds.Except(existingIds).ToList();

            if (missing.Count > 0)
            {
                throw new InvalidTemplateException($"Unknown component ids: {string.Join(", ", missing)}");
            }

            var boardData = JsonSerializer.Serialize(new
            {
                version = 1,
                board = new { width = dto.Board.Width, height = dto.Board.Height },
                placedComponents = placed.Select(p => new
                {
                    instanceId = p.InstanceId,
                    componentId = p.ComponentId,
                    x = p.X,
                    y = p.Y,
                    rotation = p.Rotation
                })
            });

            var template = new Template
            {
                Name = name,
                Description = string.IsNullOrWhiteSpace(dto.Description) ? null : dto.Description,
                BoardData = boardData,
                PreviewImagePath = "",
                OwnerId = userId,
                CreatedAt = DateTime.UtcNow
            };

            await _templateRepository.AddAsync(template);
            return template.Id;
        }
    }
}
