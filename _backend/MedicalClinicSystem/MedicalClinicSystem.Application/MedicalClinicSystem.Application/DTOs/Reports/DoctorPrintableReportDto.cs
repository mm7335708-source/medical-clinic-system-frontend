namespace MedicalClinicSystem.Application.DTOs.Reports
{
    public class DoctorPrintableReportDto
    {
        public Guid DoctorId { get; set; }
        public string DoctorName { get; set; } = string.Empty;
        public string SpecialtyName { get; set; } = string.Empty;
        public string ClinicName { get; set; } = string.Empty;
        public int ExperienceYears { get; set; }

        public int AppointmentsThisWeek { get; set; }
        public int TotalVisits { get; set; }
        public DateTime? LastVisitDate { get; set; }

        public List<DoctorScheduleReportItemDto> WeeklySchedule { get; set; } = new();
        public List<DoctorClinicWorkloadItemDto> WorkloadByClinic { get; set; } = new();
    }

    public class DoctorScheduleReportItemDto
    {
        public int DayOfWeek { get; set; }
        public string StartTime { get; set; } = string.Empty;
        public string EndTime { get; set; } = string.Empty;
    }

    public class DoctorClinicWorkloadItemDto
    {
        public Guid ClinicId { get; set; }
        public string ClinicName { get; set; } = string.Empty;
        public int VisitsCount { get; set; }
        public int AppointmentsCount { get; set; }
    }
}
