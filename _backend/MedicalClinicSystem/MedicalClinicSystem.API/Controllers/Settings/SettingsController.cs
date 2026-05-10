using MedicalClinicSystem.API.Authorization;
using MedicalClinicSystem.Application.DTOs.Settings;
using MedicalClinicSystem.Application.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MedicalClinicSystem.API.Controllers.Settings
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize(Roles = AppRoles.AllStaff)]
    public class SettingsController : ControllerBase
    {
        private readonly IClinicSettingsService _settingsService;

        public SettingsController(IClinicSettingsService settingsService)
        {
            _settingsService = settingsService;
        }

        [HttpGet("current")]
        public async Task<ActionResult<ClinicSettingsResponseDto>> GetCurrent(CancellationToken cancellationToken)
        {
            var result = await _settingsService.GetCurrentAsync(cancellationToken);
            return Ok(result);
        }

        [Authorize(Roles = AppRoles.AdminOnly)]
        [HttpGet("clinic/{clinicId:guid}")]
        public async Task<ActionResult<ClinicSettingsResponseDto>> GetByClinicId(Guid clinicId, CancellationToken cancellationToken)
        {
            var result = await _settingsService.GetByClinicIdAsync(clinicId, cancellationToken);
            return Ok(result);
        }

        [Authorize(Roles = AppRoles.AdminOrReceptionist)]
        [HttpPut("current")]
        public async Task<ActionResult<ClinicSettingsResponseDto>> UpsertCurrent([FromBody] UpdateClinicSettingsRequestDto request, CancellationToken cancellationToken)
        {
            var result = await _settingsService.UpsertCurrentAsync(request, cancellationToken);
            return Ok(result);
        }
    }
}
