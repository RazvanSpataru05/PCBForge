using Microsoft.EntityFrameworkCore;
using PCBForge.backend.Data;
using PCBForge.backend.Models;

namespace PCBForge.backend.Repositories
{
    public class TemplateRepository : ITemplateRepository
    {
        private readonly AppDbContext _context;

        public TemplateRepository(AppDbContext context)
        {
            _context = context;
        }

        public async Task AddAsync(Template template)
        {
            _context.Templates.Add(template);
            await _context.SaveChangesAsync();
        }
        public async Task<bool> ExistsByOwnerAndNameAsync(int ownerId, string name)
        {
            return await _context.Templates
                .AnyAsync(t => t.OwnerId == ownerId && t.Name.ToLower() == name.ToLower());
        }
        public async Task<Template?> GetByIdAsync(int id)
        {
            return await _context.Templates
                .FirstOrDefaultAsync(t => t.Id == id);
        }
        public async Task UpdateAsync(Template template)
        {
            _context.Templates.Update(template);
            await _context.SaveChangesAsync();
        }
    }
}
