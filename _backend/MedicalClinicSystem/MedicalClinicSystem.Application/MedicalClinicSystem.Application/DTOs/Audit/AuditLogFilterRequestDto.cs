using MedicalClinicSystem.Application.DTOs.Common;

namespace MedicalClinicSystem.Application.DTOs.Audit
{
    public class AuditLogFilterRequestDto : PaginationRequestDto
    {
        public string? Action { get; set; }
        public string? EntityName { get; set; }
        public Guid? UserId { get; set; }
        public Guid? ClinicId { get; set; }
        public DateTime? FromDate { get; set; }
        public DateTime? ToDate { get; set; }
    }
}
