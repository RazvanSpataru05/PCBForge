
namespace PCBForge.backend.Exceptions
{
    public class VersionDoesNotExistException : AppException
    {
        public VersionDoesNotExistException(string message) : base(message) { }
    }
}
