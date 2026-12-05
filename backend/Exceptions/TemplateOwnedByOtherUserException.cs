namespace PCBForge.backend.Exceptions
{
    public class TemplateOwnedByOtherUserException : AppException
    {
        public TemplateOwnedByOtherUserException(string message) : base(message) { }
    }
}
