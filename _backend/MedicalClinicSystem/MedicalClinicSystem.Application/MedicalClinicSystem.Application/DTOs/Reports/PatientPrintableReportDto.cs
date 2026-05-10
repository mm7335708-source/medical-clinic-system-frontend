namespace MedicalClinicSystem.Application.DTOs.Reports
{
    public class PatientPrintableReportDto
    {
        public Guid PatientId { get; set; }
        public string PatientName { get; set; } = string.Empty;
        public string PhoneNumber { get; set; } = string.Empty;
        public DateTime DateOfBirth { get; set; }
        public string? Address { get; set; }

        public int TotalAppointments { get; set; }
        public int TotalVisits { get; set; }
        public DateTime? LastVisitDate { get; set; }

        public List<PatientReportAppointmentItemDto> AppointmentsHistory { get; set; } = new();
        public List<PatientReportVisitItemDto> VisitsHistory { get; set; } = new();
        public List<PatientClinicVisitGroupDto> VisitsGroupedByClinic { get; set; } = new();
    }

    public class PatientReportAppointmentItemDto
    {
        public Guid AppointmentId { get; set; }
        public DateTime AppointmentDate { get; set; }
        public string StartTime { get; set; } = string.Empty;
        public string DoctorName { get; set; } = string.Empty;
        public string ClinicName { get; set; } = string.Empty;
        public string Status { get; set; } = string.Empty;
    }

    public class PatientReportVisitItemDto
    {
        public Guid VisitId { get; set; }
        public DateTime VisitDate { get; set; }
        public string DoctorName { get; set; } = string.Empty;
        public string ClinicName { get; set; } = string.Empty;
        public string ChiefComplaint { get; set; } = string.Empty;
        public string? Diagnosis { get; set; }
        public DateTime? FollowUpDate { get; set; }
    }

    public class PatientClinicVisitGroupDto
    {
        public Guid ClinicId { get; set; }
        public string ClinicName { get; set; } = string.Empty;
        public int VisitsCount { get; set; }
    }
}
