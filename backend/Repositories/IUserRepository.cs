using PCBForge.backend.Models;

namespace PCBForge.backend.Repositories
{
    public interface IUserRepository
    {
        public Task<User?> GetByEmailAsync(string email);
        public Task AddAsync(User user);
    }
}
