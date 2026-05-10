namespace MedicalClinicSystem.Domain.Entities
{
    public class ClinicSetting : BaseEntity
    {
        public Guid? ClinicId { get; set; }
        public Clinic? Clinic { get; set; }

        public string BusinessDisplayName { get; set; } = string.Empty;
        public string? LogoPath { get; set; }
        public int AppointmentSlotDurationMinutes { get; set; } = 30;
        public string DefaultWorkDays { get; set; } = "0,1,2,3,4,5,6";
        public string? CancellationPolicyText { get; set; }
        public string? ReportFooterText { get; set; }
        public bool IsDemoMode { get; set; }
    }
}
