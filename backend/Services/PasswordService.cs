using BC = BCrypt.Net.BCrypt;

namespace PCBForge.backend.Services
{
    public class PasswordService : IPasswordService
    {
        private const int WorkFactor = 12;

        public string Hash(string password)
        { 
            return BC.HashPassword(password, WorkFactor);
        }

        public bool Verify(string password, string hash)
        {
            return BCrypt.Net.BCrypt.Verify(password, hash);
        }
    }
}
