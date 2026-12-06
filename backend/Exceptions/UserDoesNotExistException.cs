namespace PCBForge.backend.Exceptions
{
    public class UserDoesNotExistException : AppException
    {
        public UserDoesNotExistException(string message) : base(message) { }
    }
}
