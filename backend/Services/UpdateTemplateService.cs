using Microsoft.EntityFrameworkCore;
using PCBForge.backend.Exceptions;
using PCBForge.backend.Models.DTOs;
using PCBForge.backend.Repositories;
using System.Text.Json;

namespace PCBForge.backend.Services
{
    public class UpdateTemplateService : IUpdateTemplateService
    {
        private const int RotationStep = 15;
        private readonly ITemplateRepository _templateRepository;
        private readonly IComponentRepository _componentRepository;

        public UpdateTemplateService(
            ITemplateRepository templateRepository,
            IComponentRepository componentRepository)
        {
            _templateRepository = templateRepository;
            _componentRepository = componentRepository;
        }

        public async Task UpdateAsync(int id, UpdateTemplateDto dto, int userId)
        {
            var template = await _templateRepository.GetByIdAsync(id);
            if (template == null)
            {
                throw new TemplateDoesNotExistException("Template does not exist.");
            }

            if (template.OwnerId != userId)
            {
                throw new TemplateOwnedByOtherUserException("Templated is owned by another user.");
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
            var existingIds = await _componentRepository.GetExistingIdsAsync(requestedIds);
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

            template.BoardData = boardData;
            template.UpdatedAt = DateTime.UtcNow;

            await _templateRepository.UpdateAsync(template);
        }

        public async Task UpdateDetailsAsync(int id, EditTemplateDetailsDto dto, int userId)
        {
            var name = dto.Name.Trim();
            if (name.Length == 0)
            {
                throw new InvalidTemplateException("Template name is required.");
            }

            if (await _templateRepository.ExistsByOwnerAndNameAsync(userId, name, id))
            {
                throw new InvalidTemplateException("You already have a template with this name.");
            }

            var description = string.IsNullOrWhiteSpace(dto.Description) ? null : dto.Description;

            await _templateRepository.UpdateDetailsAsync(id, dto with { Name = name, Description = description }, userId);
        }
    }
}
