namespace PCBForge.backend.Exceptions
{
    public class TemplateAlreadyOwnedException : AppException
    {
        public TemplateAlreadyOwnedException(string message) : base(message) { }
    }
}
