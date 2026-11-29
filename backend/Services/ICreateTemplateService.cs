using PCBForge.backend.Models.DTOs;

namespace PCBForge.backend.Services
{
    public interface ICreateTemplateService
    {
        Task<int> CreateAsync(CreateTemplateDto dto, int userId, CancellationToken ct = default);
    }
}
