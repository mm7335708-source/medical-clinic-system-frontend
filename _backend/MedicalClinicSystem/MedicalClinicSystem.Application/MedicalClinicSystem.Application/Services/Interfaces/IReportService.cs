using MedicalClinicSystem.Application.DTOs.Reports;

namespace MedicalClinicSystem.Application.Services.Interfaces
{
    public interface IReportService
    {
        Task<PatientPrintableReportDto> GetPatientPrintableAsync(Guid patientId, CancellationToken cancellationToken = default);
        Task<DoctorPrintableReportDto> GetDoctorPrintableAsync(Guid doctorId, CancellationToken cancellationToken = default);
        Task<ClinicPrintableReportDto> GetClinicPrintableAsync(Guid clinicId, CancellationToken cancellationToken = default);
        Task<List<NoShowAppointmentReportItemDto>> GetNoShowAppointmentsAsync(DateTime? fromDate, DateTime? toDate, CancellationToken cancellationToken = default);
        Task<List<FollowUpDueReportItemDto>> GetFollowUpDueAsync(DateTime? fromDate, DateTime? toDate, CancellationToken cancellationToken = default);
        Task<ReceptionDailySummaryReportDto> GetReceptionDailySummaryAsync(DateTime? date, CancellationToken cancellationToken = default);
    }
}
