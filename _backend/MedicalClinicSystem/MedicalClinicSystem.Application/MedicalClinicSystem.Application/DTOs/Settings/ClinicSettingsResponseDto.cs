namespace MedicalClinicSystem.Application.DTOs.Settings
{
    public class ClinicSettingsResponseDto
    {
        public Guid Id { get; set; }
        public Guid? ClinicId { get; set; }
        public string BusinessDisplayName { get; set; } = string.Empty;
        public string? LogoPath { get; set; }
        public int AppointmentSlotDurationMinutes { get; set; }
        public string DefaultWorkDays { get; set; } = string.Empty;
        public string? CancellationPolicyText { get; set; }
        public string? ReportFooterText { get; set; }
        public bool IsDemoMode { get; set; }
        public DateTime UpdatedAt { get; set; }
    }
}
