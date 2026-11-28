using Microsoft.EntityFrameworkCore;
using PCBForge.backend.Data;
using PCBForge.backend.Models;

namespace PCBForge.backend.Services
{
    public class ComponentRepository : IComponentRepository
    {
        private readonly AppDbContext _context;

        public ComponentRepository(AppDbContext context)
        {
            _context = context;
        }

        public async Task<List<Component>> GetAllAsync()
        {
            return await _context.Components
                .Include(c => c.ComponentType)
                .AsNoTracking()
                .ToListAsync();
        }

        public async Task<List<ComponentType>> GetTypesAsync()
        {
            return await _context.ComponentTypes.ToListAsync();
        }

        public async Task<Component?> GetByIdAsync(int id)
        {
            return await _context.Components.FirstOrDefaultAsync(c => c.Id == id);
        }
    }
}
