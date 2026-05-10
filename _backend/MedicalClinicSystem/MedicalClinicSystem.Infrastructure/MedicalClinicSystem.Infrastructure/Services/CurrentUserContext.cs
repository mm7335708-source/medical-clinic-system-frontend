using System.Security.Claims;
using MedicalClinicSystem.Application.Services.Interfaces;
using Microsoft.AspNetCore.Http;

namespace MedicalClinicSystem.Infrastructure.Services
{
    public class CurrentUserContext : ICurrentUserContext
    {
        private readonly IHttpContextAccessor _httpContextAccessor;

        public CurrentUserContext(IHttpContextAccessor httpContextAccessor)
        {
            _httpContextAccessor = httpContextAccessor;
        }

        private ClaimsPrincipal? User => _httpContextAccessor.HttpContext?.User;

        public bool IsAuthenticated => User?.Identity?.IsAuthenticated == true;

        public Guid? UserId => ParseGuid(User?.FindFirstValue("UserId") ?? User?.FindFirstValue(ClaimTypes.NameIdentifier));
        public Guid? DoctorId => ParseGuid(User?.FindFirstValue("DoctorId"));
        public Guid? ClinicId => ParseGuid(User?.FindFirstValue("ClinicId"));
        public string? RoleName => User?.FindFirstValue(ClaimTypes.Role);

        public bool IsInRole(string roleName) => User?.IsInRole(roleName) == true;
        public bool IsAdmin => IsInRole("Admin");

        private static Guid? ParseGuid(string? value) => Guid.TryParse(value, out var parsed) ? parsed : null;
    }
}
