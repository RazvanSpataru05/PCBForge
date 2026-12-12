namespace PCBForge.backend.Exceptions
{
    public class InvalidWebhookException : AppException
    {
        public InvalidWebhookException(string message) : base(message) { }
    }
}
