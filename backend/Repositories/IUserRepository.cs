using PCBForge.backend.Models;

namespace PCBForge.backend.Repositories
{
    public interface IUserRepository
    {
        public Task<User?> GetByEmailAsync(string email);
        public Task<User?> GetByIdAsync(int userId);
        public Task AddAsync(User user);
        public Task UpdateAsync(User user);
    }
}
