using PCBForge.backend.Models.DTOs;

namespace PCBForge.backend.Services
{
    public interface IBoardDataService
    {
        public Task<string> ValidateAndSerializeAsync(IBoardContent board, 
            CancellationToken ct = default);
        public StoredBoardData Deserialize(string boardData);
    }
}
