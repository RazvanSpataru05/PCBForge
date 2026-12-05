namespace PCBForge.backend.Exceptions
{
    public class TemplateLockedException : AppException
    {
        public TemplateLockedException(string message) : base(message) { }
    }
}
