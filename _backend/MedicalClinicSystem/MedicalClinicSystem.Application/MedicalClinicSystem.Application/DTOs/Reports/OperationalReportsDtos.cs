namespace MedicalClinicSystem.Application.DTOs.Reports
{
    public class NoShowAppointmentReportItemDto
    {
        public Guid AppointmentId { get; set; }
        public DateTime AppointmentDate { get; set; }
        public string StartTime { get; set; } = string.Empty;
        public Guid DoctorId { get; set; }
        public string DoctorName { get; set; } = string.Empty;
        public Guid PatientId { get; set; }
        public string PatientName { get; set; } = string.Empty;
        public Guid ClinicId { get; set; }
        public string ClinicName { get; set; } = string.Empty;
    }

    public class FollowUpDueReportItemDto
    {
        public Guid VisitId { get; set; }
        public DateTime VisitDate { get; set; }
        public DateTime FollowUpDate { get; set; }
        public Guid PatientId { get; set; }
        public string PatientName { get; set; } = string.Empty;
        public Guid DoctorId { get; set; }
        public string DoctorName { get; set; } = string.Empty;
        public Guid ClinicId { get; set; }
        public string ClinicName { get; set; } = string.Empty;
    }

    public class ReceptionDailySummaryReportDto
    {
        public DateTime Date { get; set; }
        public int TotalAppointments { get; set; }
        public int PendingAppointments { get; set; }
        public int ConfirmedAppointments { get; set; }
        public int CancelledAppointments { get; set; }
        public int CompletedAppointments { get; set; }
        public int VisitsCount { get; set; }
        public int NoShowCount { get; set; }
    }
}
