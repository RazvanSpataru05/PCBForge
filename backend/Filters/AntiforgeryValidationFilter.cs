using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;

namespace PCBForge.backend.Filters
{
    public class AntiforgeryValidationFilter : IAsyncAuthorizationFilter
    {
        public const string ErrorCode = "csrf_token_invalid";

        private readonly IAntiforgery _antiforgery;

        public AntiforgeryValidationFilter(IAntiforgery antiforgery)
        {
            _antiforgery = antiforgery;
        }

        public async Task OnAuthorizationAsync(AuthorizationFilterContext context)
        {
            var metadata =
                context.HttpContext.GetEndpoint()?.Metadata.GetMetadata<IAntiforgeryMetadata>();
            if (metadata is {RequiresValidation: false})
            {
                return;
            }

            if (!await _antiforgery.IsRequestValidAsync(context.HttpContext))
            {
                context.Result = new BadRequestObjectResult(new
                {
                    code = ErrorCode,
                    message = "Your security token is missing or expired. Please try again."
                }); 
            }
        }
    }
}
