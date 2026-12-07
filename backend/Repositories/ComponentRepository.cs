using Microsoft.EntityFrameworkCore;
using PCBForge.backend.Data;
using PCBForge.backend.Models;

namespace PCBForge.backend.Repositories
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
                .Include(c => c.Type)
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

        public async Task<List<int>> GetExistingIdsAsync(IEnumerable<int> ids, CancellationToken ct = default)
        {
            var idList = ids.ToList();

            return await _context.Components
                .Where(c => idList.Contains(c.Id))
                .Select(c => c.Id)
                .ToListAsync(ct);
        }

        public async Task<Dictionary<int, decimal>> GetCurrentPricesAsync()
        {
            var now = DateTime.UtcNow;

            return await _context.ComponentPrices
                .Where(p => p.ValidFrom <= now
                        && !_context.ComponentPrices.Any(newer => newer.ComponentId == p.ComponentId
                            && newer.ValidFrom <= now
                            && newer.ValidFrom > p.ValidFrom))
                .AsNoTracking()
                .ToDictionaryAsync(p => p.ComponentId, p => p.Price);
        }
    }
}
