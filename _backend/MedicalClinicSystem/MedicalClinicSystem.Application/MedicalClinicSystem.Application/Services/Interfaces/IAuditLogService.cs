using MedicalClinicSystem.Application.DTOs.Audit;
using MedicalClinicSystem.Application.DTOs.Common;

namespace MedicalClinicSystem.Application.Services.Interfaces
{
    public interface IAuditLogService
    {
        Task RecordAsync(CreateAuditLogRequestDto request, CancellationToken cancellationToken = default);
        Task<PagedResultDto<AuditLogResponseDto>> GetPagedAsync(AuditLogFilterRequestDto request, CancellationToken cancellationToken = default);
    }
}
