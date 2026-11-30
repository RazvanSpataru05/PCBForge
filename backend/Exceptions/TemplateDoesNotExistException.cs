namespace PCBForge.backend.Exceptions
{
    public class TemplateDoesNotExistException : Exception
    {
        public TemplateDoesNotExistException(string message) : base(message) { }
    }
}
