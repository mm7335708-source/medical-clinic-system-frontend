using MedicalClinicSystem.API.Authorization;
using MedicalClinicSystem.Application.DTOs.Audit;
using MedicalClinicSystem.Application.DTOs.Common;
using MedicalClinicSystem.Application.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MedicalClinicSystem.API.Controllers.Audit
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize(Roles = AppRoles.AdminOnly)]
    public class AuditLogsController : ControllerBase
    {
        private readonly IAuditLogService _auditLogService;

        public AuditLogsController(IAuditLogService auditLogService)
        {
            _auditLogService = auditLogService;
        }

        [HttpGet("paged")]
        public async Task<ActionResult<PagedResultDto<AuditLogResponseDto>>> GetPaged([FromQuery] AuditLogFilterRequestDto request, CancellationToken cancellationToken)
        {
            var result = await _auditLogService.GetPagedAsync(request, cancellationToken);
            return Ok(result);
        }
    }
}
