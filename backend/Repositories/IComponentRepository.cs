using PCBForge.backend.Models;

namespace PCBForge.backend.Repositories
{
    public interface IComponentRepository
    {
        public Task<List<Component>> GetAllAsync();
        public Task<List<ComponentType>> GetTypesAsync();
        public Task<Component?> GetByIdAsync(int id);
        public Task<List<int>> GetExistingIdsAsync(IEnumerable<int> ids, CancellationToken ct = default);
        public Task<Dictionary<int, decimal>> GetCurrentPricesAsync();
    }
}
