using PCBForge.backend.Exceptions;
using PCBForge.backend.Models;
using PCBForge.backend.Models.DTOs;
using PCBForge.backend.Repositories;
using System.Text.Json;

namespace PCBForge.backend.Services
{
    public class GetTemplateService : IGetTemplateService
    {
        private readonly ITemplateRepository _templateRepository;
        private static readonly JsonSerializerOptions JsonOptions = new()
        {
            PropertyNameCaseInsensitive = true
        };

        public GetTemplateService(ITemplateRepository templateRepository)
        {
            _templateRepository = templateRepository;
        }

        public async Task<TemplateDetailsDto> GetByIdAsync(int id, int userId)
        {
            var template = await _templateRepository.GetByIdAsync(id);
            if (template == null)
            {
                throw new TemplateDoesNotExistException("Template does not exist.");
            }

            if (template.OwnerId != userId)
            {
                throw new TemplateOwnedByOtherUserException("Template is owned by another user.");
            }

            var data = JsonSerializer.Deserialize<StoredBoardData>(template.BoardData, JsonOptions)
                ?? throw new InvalidOperationException("Template board data is corrupted.");

            return new TemplateDetailsDto
            {
                Id = template.Id,
                Name = template.Name,
                Description = template.Description,
                Board = data.Board,
                PlacedComponents = data.PlacedComponents
            };
        }
        public async Task<List<TemplateListItemDto>> GetAllByOwnerAsync(int ownerId)
        {
            return await _templateRepository.GetByOwnerIdAsync(ownerId);
        }
    }
}
