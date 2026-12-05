using PCBForge.backend.Models;

namespace PCBForge.backend.Repositories
{
    public interface IRoleRepository
    {
        public Task<Role?> GetByNameAsync(string name);
    }
}
