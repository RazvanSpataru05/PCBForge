using Microsoft.EntityFrameworkCore.Metadata.Conventions;
using PCBForge.backend.Models.DTOs;

namespace PCBForge.backend.Services
{
    public interface IUpdateTemplateService
    {
        public Task UpdateAsync(int id, UpdateTemplateDto dto, int userId);
        public Task UpdateDetailsAsync(int id, EditTemplateDetailsDto dto, int userId);
        public Task<string> UpdatePreviewAsync(int id, IFormFile file, int userId);
    }
}
