namespace PCBForge.backend.Exceptions
{
    public class NotAdminException : AppException
    {
        public NotAdminException(string message) : base(message) { }
    }
}
