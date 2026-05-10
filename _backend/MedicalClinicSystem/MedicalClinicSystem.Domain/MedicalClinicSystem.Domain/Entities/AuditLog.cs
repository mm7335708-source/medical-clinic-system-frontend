namespace MedicalClinicSystem.Domain.Entities
{
    public class AuditLog : BaseEntity
    {
        public string Action { get; set; } = string.Empty;
        public string EntityName { get; set; } = string.Empty;
        public Guid? EntityId { get; set; }
        public string? Details { get; set; }
        public Guid? UserId { get; set; }
        public Guid? ClinicId { get; set; }
    }
}
