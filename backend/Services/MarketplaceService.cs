using Microsoft.EntityFrameworkCore;
using PCBForge.backend.Exceptions;
using PCBForge.backend.Models;
using PCBForge.backend.Models.DTOs;
using PCBForge.backend.Repositories;
using PCBForge.backend.Utils;
using System.Text.RegularExpressions;

namespace PCBForge.backend.Services
{
    public partial class MarketplaceService : IMarketplaceService
    {
        public const string SucceededStatus = "succeeded";

        private readonly ITemplateRepository _templateRepository;
        private readonly ITemplateVersionRepository _versionRepository;
        private readonly IPurchaseRepository _purchaseRepository;
        private readonly IBoardDataService _boardDataService;
        private readonly IPaymentGateway _paymentGateway;
        private readonly ILogger<MarketplaceService> _logger;

        public MarketplaceService(
            ITemplateRepository templateRepository,
            ITemplateVersionRepository versionRepository,
            IPurchaseRepository purchaseRepository,
            IBoardDataService boardDataService,
            IPaymentGateway paymentGateway,
            ILogger<MarketplaceService> logger)
        {
            _templateRepository = templateRepository;
            _versionRepository = versionRepository;
            _purchaseRepository = purchaseRepository;
            _boardDataService = boardDataService;
            _paymentGateway = paymentGateway;
            _logger = logger;
        }

        public async Task<MarketplaceTemplateDto> GetTemplateAsync(int templateId, int userId)
        {
            var template = await _templateRepository.GetMarketplaceDetailsAsync(templateId, userId)
                ?? throw new TemplateDoesNotExistException("Template does not exist.");

            var latest = await _versionRepository.GetLatestAsync(templateId);
            if (latest is null)
            {
                return template;
            }

            var board = _boardDataService.Deserialize(latest.BoardData);
            return template with
            {
                Width = board.Board.Width,
                Height = board.Board.Height,
                Layers = board.Board.Layers,
                PartCount = board.PlacedComponents.Count
            };
        }

        public async Task<string> StartCheckoutAsync(int templateId, int userId, CancellationToken ct = default)
        {
            var template = await _templateRepository.GetByIdAsync(templateId);
            if (template is null || !template.IsPublic)
            {
                throw new TemplateDoesNotExistException("Template does not exist.");
            }

            if (template.OwnerId == userId)
            {
                throw new TemplateNotForSaleException("You can't buy your own template.");
            }

            var price = await _templateRepository.GetCurrentPriceAsync(templateId)
                ?? throw new TemplateNotForSaleException("This template isn't for sale yet.");

            if (price == 0)
            {
                throw new TemplateNotForSaleException("This template is free.");
            }

            if (await _purchaseRepository.HasUserPurchasedAsync(userId, templateId))
            {
                throw new TemplateAlreadyOwnedException("You already own this template.");
            }

            var session = await _paymentGateway.CreateCheckoutSessionAsync(
                new CheckoutRequest(templateId, userId, template.Name, TemplatePricing.ToCents(price)),
                ct
                );

            return session.ClientSecret
                ?? throw new PaymentProviderException("Payments are unavailable right now. Try again in a few minutes.");
        }

        public async Task<CheckoutStatusDto> GetCheckoutStatusAsync(string sessionId, int userId, CancellationToken ct = default)
        {
            if (!SessionIdPattern().IsMatch(sessionId))
            {
                throw new CheckoutDoesNotExistException("Checkout does not exist.");
            }

            var session = await _paymentGateway.GetCheckoutSessionAsync(sessionId, ct);
            if (session is null || session.UserId != userId)
            {
                throw new CheckoutDoesNotExistException("Checkout does not exist.");
            }

            string status;
            if (session.IsPaid)
            {
                await RecordPurchaseAsync(session);
                status = "paid";
            }
            else if (session.Status == "expired")
            {
                status = "expired";
            }
            else if (session.Status == "complete")
            {
                status = "processing";
            }
            else
            {
                status = "open";
            }

            var template = await _templateRepository.GetByIdAsync(session.TemplateId);
            return new CheckoutStatusDto
            {
                Status = status,
                TemplateId = session.TemplateId,
                TemplateName = template?.Name
            };
        }

        public async Task HandleWebhookAsync(string payload, string? signatureHeader)
        {
            var session = _paymentGateway.ReadPaidCheckoutEvent(payload, signatureHeader);
            if (session is not null)
            {
                await RecordPurchaseAsync(session);
            }
        }

        public async Task<List<PurchasedTemplateDto>> GetPurchasesAsync(int userId)
        {
            return await _purchaseRepository.GetSucceededByUserAsync(userId);
        }

        private async Task RecordPurchaseAsync(CheckoutSession session)
        {
            if (await _purchaseRepository.ExistsByReferenceAsync(session.Id))
            {
                return;
            }

            if (await _templateRepository.GetByIdAsync(session.TemplateId) is null)
            {
                _logger.LogError("Paid checkout {SessionId} points to template {TemplateId}, which no longer exists",
                    session.Id, session.TemplateId);
                return;
            }

            try
            {
                await _purchaseRepository.AddAsync(new Purchase
                {
                    UserId = session.UserId,
                    TemplateId = session.TemplateId,
                    PricePaid = session.AmountCents / 100m,
                    PaymentReference = session.Id,
                    Status = SucceededStatus,
                    PurchasedAt = DateTime.UtcNow
                });
                _logger.LogInformation("User {UserId} bought template {TemplateId} for {Amount} EUR (checkout {SessionId})",
                    session.UserId, session.TemplateId, session.AmountCents / 100m, session.Id);
            }
            catch (DbUpdateException)
            {
                if (!await _purchaseRepository.ExistsByReferenceAsync(session.Id))
                {
                    throw;
                }
            }
        }

        [GeneratedRegex("^cs_[A-Za-z0-9_]{1,250}$")]
        private static partial Regex SessionIdPattern();
    }
}
