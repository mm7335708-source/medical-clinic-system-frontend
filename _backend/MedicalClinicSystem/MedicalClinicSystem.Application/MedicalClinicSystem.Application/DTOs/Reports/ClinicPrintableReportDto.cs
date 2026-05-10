namespace MedicalClinicSystem.Application.DTOs.Reports
{
    public class ClinicPrintableReportDto
    {
        public Guid ClinicId { get; set; }
        public string ClinicName { get; set; } = string.Empty;
        public string City { get; set; } = string.Empty;
        public string Address { get; set; } = string.Empty;
        public string PhoneNumber { get; set; } = string.Empty;

        public int DoctorsCount { get; set; }
        public int AppointmentsCount { get; set; }
        public int VisitsCount { get; set; }
        public int AppointmentsToday { get; set; }
        public int VisitsToday { get; set; }
    }
}
