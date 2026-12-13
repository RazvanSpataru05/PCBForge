using System.Security.Claims;

namespace PCBForge.backend.Utils
{
    public static class ClaimsPrincipalExtensions
    {
        public static bool TryGetUserId(this ClaimsPrincipal user, out int userId)
        {
            return int.TryParse(user.FindFirstValue(ClaimTypes.NameIdentifier), out userId);
        }
    }
}
