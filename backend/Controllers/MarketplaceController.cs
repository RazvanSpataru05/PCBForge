using Microsoft.AspNetCore.Antiforgery;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PCBForge.backend.Exceptions;
using PCBForge.backend.Services;
using System.Security.Claims;

namespace PCBForge.backend.Controllers
{
    [Authorize]
    [ApiController]
    [Route("api/[controller]")]
    public class MarketplaceController : ControllerBase
    {
        private readonly IMarketplaceService _marketplaceService;
        private readonly ILogger<MarketplaceController> _logger;

        public MarketplaceController(
            IMarketplaceService marketplaceService,
            ILogger<MarketplaceController> logger)
        {
            _marketplaceService = marketplaceService;
            _logger = logger;
        }

        [HttpGet("templates/{id}")]
        public async Task<IActionResult> GetTemplate(int id)
        {
            if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out int userId))
            {
                return Unauthorized("User ID claim is missing or is invalid.");
            }

            try
            {
                return Ok(await _marketplaceService.GetTemplateAsync(id, userId));
            }
            catch (TemplateDoesNotExistException ex)
            {
                return NotFound(ex.Message);
            }
        }

        [HttpPost("templates/{id}/checkout")]
        public async Task<IActionResult> StartCheckout(int id)
        {
            if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out int userId))
            {
                return Unauthorized("User ID claim is missing or is invalid.");
            }

            try
            {
                var clientSecret = await _marketplaceService.StartCheckoutAsync(id, userId, HttpContext.RequestAborted);
                return Ok(new { clientSecret });
            }
            catch (TemplateDoesNotExistException ex)
            {
                return NotFound(ex.Message);
            }
            catch (TemplateNotForSaleException ex)
            {
                return BadRequest(ex.Message);
            }
            catch (TemplateAlreadyOwnedException ex)
            {
                return Conflict(ex.Message);
            }
            catch (PaymentProviderException ex)
            {
                return StatusCode(StatusCodes.Status502BadGateway, ex.Message);
            }
        }

        [HttpGet("checkout/{sessionId}")]
        public async Task<IActionResult> GetCheckoutStatus(string sessionId)
        {
            if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out int userId))
            {
                return Unauthorized("User ID claim is missing or is invalid.");
            }

            try
            {
                return Ok(await _marketplaceService.GetCheckoutStatusAsync(sessionId, userId, HttpContext.RequestAborted));
            }
            catch (CheckoutDoesNotExistException ex)
            {
                return NotFound(ex.Message);
            }
            catch (PaymentProviderException ex)
            {
                return StatusCode(StatusCodes.Status502BadGateway, ex.Message);
            }
        }

        [HttpGet("purchases")]
        public async Task<IActionResult> GetPurchases()
        {
            if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out int userId))
            {
                return Unauthorized("User ID claim is missing or is invalid.");
            }

            return Ok(await _marketplaceService.GetPurchasesAsync(userId));
        }

        [AllowAnonymous]
        [RequireAntiforgeryToken(false)]
        [HttpPost("webhook")]
        public async Task<IActionResult> Webhook()
        {
            using var reader = new StreamReader(Request.Body);
            var payload = await reader.ReadToEndAsync(HttpContext.RequestAborted);

            try
            {
                await _marketplaceService.HandleWebhookAsync(payload, Request.Headers["Stripe-Signature"]);
                return Ok();
            }
            catch (InvalidWebhookException ex)
            {
                _logger.LogWarning("Rejected a payment webhook from {ClientIp}: {Reason}",
                    HttpContext.Connection.RemoteIpAddress, ex.Message);
                return BadRequest(ex.Message);
            }
        }
    }
}
