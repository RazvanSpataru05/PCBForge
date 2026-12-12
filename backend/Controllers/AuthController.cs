using PCBForge.backend.Exceptions;
using PCBForge.backend.Models.DTOs;
using PCBForge.backend.Services;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Antiforgery;
using System.Security.Claims;
using PCBForge.backend.Utils;

namespace PCBForge.backend.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class AuthController : ControllerBase
    {
        private readonly IAuthService _authService;
        private readonly IProfileService _profileService;
        private readonly IAntiforgery _antiforgery;
        private readonly ICaptchaService _captchaService;
        private readonly ILogger<AuthController> _logger;

        public AuthController(
            IAuthService authService,
            IProfileService profileService,
            IAntiforgery antiforgery,
            ICaptchaService captchaService,
            ILogger<AuthController> logger)
        {
            _authService = authService;
            _profileService = profileService;
            _antiforgery = antiforgery;
            _captchaService = captchaService;
            _logger = logger;
        }

        [HttpGet("csrf")]
        public IActionResult Csrf()
        {
            var tokens = _antiforgery.GetAndStoreTokens(HttpContext);
            return Ok(new { token = tokens.RequestToken });
        }

        [HttpPost("register")]
        [EnableRateLimiting(RateLimitPolicies.Auth)]
        public async Task<IActionResult> Register(RegisterDto dto)
        {
            var remoteIp = HttpContext.Connection.RemoteIpAddress?.ToString();
            if (!await _captchaService.VerifyAsync(dto.CaptchaToken, remoteIp, HttpContext.RequestAborted))
            {
                _logger.LogWarning("Registration from {ClientIp} failed the CAPTCHA check", remoteIp);
                return BadRequest(new
                {
                    code = "captcha_failed",
                    message = "The security check failed. Please complete it again."
                });
            }

            try
            {
                var user = await _authService.RegisterAsync(dto);
                _logger.LogInformation("User {UserId} registered from {ClientIp}", user.Id, remoteIp);
                var userResponseDto = new UserResponseDto
                {
                    Id = user.Id,
                    FirstName = user.FirstName,
                    LastName = user.LastName,
                    Email = user.Email
                };

                return StatusCode(StatusCodes.Status201Created, userResponseDto);
            }
            catch (EmailAlreadyExistsException ex)
            {
                _logger.LogInformation("Registration from {ClientIp} refused: the email is already used", remoteIp);
                return Conflict(new { message = ex.Message });
            }
        }

        [HttpPost("login")]
        [EnableRateLimiting(RateLimitPolicies.Auth)]
        public async Task<IActionResult> Login(LoginDto dto)
        {
            try
            {
                var user = await _authService.LoginAsync(dto);

                var claims = new List<Claim>
                {
                    new(ClaimTypes.NameIdentifier, user.Id.ToString()),
                    new(ClaimTypes.Email, user.Email),
                    new(ClaimTypes.GivenName, user.FirstName),
                    new(ClaimTypes.Surname, user.LastName),
                    new(ClaimTypes.Role, user.Role.Name)
                };

                var identity = new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme);
                var principal = new ClaimsPrincipal(identity);

                await HttpContext.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, principal);
                _logger.LogInformation("User {UserId} logged in from {ClientIp}", user.Id, HttpContext.Connection.RemoteIpAddress);

                var userResponseDto = new UserResponseDto
                {
                    Id = user.Id,
                    FirstName = user.FirstName,
                    LastName = user.LastName,
                    Email = user.Email,
                    Role = user.Role.Name,
                    AvatarPath = user.AvatarPath,
                };
                return StatusCode(StatusCodes.Status200OK, userResponseDto);
            }
            catch (InvalidCredentialsException ex)
            {
                _logger.LogWarning("Failed login from {ClientIp}", HttpContext.Connection.RemoteIpAddress);
                return Unauthorized(new { message = ex.Message });
            }
        }

        [HttpPost("logout")]
        [Authorize]
        public async Task<IActionResult> Logout()
        {
            await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
            _logger.LogInformation("User {UserId} logged out", User.FindFirstValue(ClaimTypes.NameIdentifier));
            return NoContent();
        }

        [HttpGet("me")]
        [Authorize]
        public async Task<IActionResult> Me()
        {
            if (!int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out int userId))
            {
                return Unauthorized("User ID claims is missing or is invalid.");
            }

            try
            {
                return Ok(await _profileService.GetAsync(userId));
            }
            catch (UserDoesNotExistException ex)
            {
                await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
                return Unauthorized(new { message = ex.Message });
            }
        }

    }
}
