namespace PCBForge.backend.Exceptions
{
    public class TemplateOwnedByOtherUserException : Exception
    {
        public TemplateOwnedByOtherUserException(string message) : base(message) { }
    }
}
