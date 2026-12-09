namespace PCBForge.backend.Repositories
{
    public interface IPurchaseRepository
    {
        public Task<bool> IsTemplateSoldAsync(int templateId);
        public Task<bool> HasUserPurchasedAsync(int userId, int templateId);
        public Task<bool> HasAnyForTemplateAsync(int templateId);
    }
}
