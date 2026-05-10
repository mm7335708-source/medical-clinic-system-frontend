namespace MedicalClinicSystem.Application.DTOs.Audit
{
    public class CreateAuditLogRequestDto
    {
        public string Action { get; set; } = string.Empty;
        public string EntityName { get; set; } = string.Empty;
        public Guid? EntityId { get; set; }
        public string? Details { get; set; }
        public Guid? UserId { get; set; }
        public Guid? ClinicId { get; set; }
    }
}
