namespace PCBForge.backend.Exceptions
{
    public class CheckoutDoesNotExistException : AppException
    {
        public CheckoutDoesNotExistException(string message) : base(message) { }
    }
}
