namespace PCBForge.backend.Exceptions
{
    public class TemplateDoesNotExistException : AppException
    {
        public TemplateDoesNotExistException(string message) : base(message) { }
    }
}
