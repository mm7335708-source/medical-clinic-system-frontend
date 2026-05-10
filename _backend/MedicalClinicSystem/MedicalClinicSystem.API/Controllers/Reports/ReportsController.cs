using MedicalClinicSystem.API.Authorization;
using MedicalClinicSystem.Application.DTOs.Reports;
using MedicalClinicSystem.Application.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MedicalClinicSystem.API.Controllers.Reports
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize(Roles = AppRoles.AllStaff)]
    public class ReportsController : ControllerBase
    {
        private readonly IReportService _reportService;

        public ReportsController(IReportService reportService)
        {
            _reportService = reportService;
        }

        [HttpGet("patients/{patientId:guid}/print")]
        public async Task<ActionResult<PatientPrintableReportDto>> GetPatientPrintable(Guid patientId, CancellationToken cancellationToken)
        {
            var result = await _reportService.GetPatientPrintableAsync(patientId, cancellationToken);
            return Ok(result);
        }

        [HttpGet("doctors/{doctorId:guid}/print")]
        public async Task<ActionResult<DoctorPrintableReportDto>> GetDoctorPrintable(Guid doctorId, CancellationToken cancellationToken)
        {
            var result = await _reportService.GetDoctorPrintableAsync(doctorId, cancellationToken);
            return Ok(result);
        }

        [HttpGet("clinics/{clinicId:guid}/print")]
        public async Task<ActionResult<ClinicPrintableReportDto>> GetClinicPrintable(Guid clinicId, CancellationToken cancellationToken)
        {
            var result = await _reportService.GetClinicPrintableAsync(clinicId, cancellationToken);
            return Ok(result);
        }

        [HttpGet("appointments/no-show")]
        public async Task<ActionResult<List<NoShowAppointmentReportItemDto>>> GetNoShow([FromQuery] DateTime? fromDate, [FromQuery] DateTime? toDate, CancellationToken cancellationToken)
        {
            var result = await _reportService.GetNoShowAppointmentsAsync(fromDate, toDate, cancellationToken);
            return Ok(result);
        }

        [HttpGet("visits/follow-up")]
        public async Task<ActionResult<List<FollowUpDueReportItemDto>>> GetFollowUpDue([FromQuery] DateTime? fromDate, [FromQuery] DateTime? toDate, CancellationToken cancellationToken)
        {
            var result = await _reportService.GetFollowUpDueAsync(fromDate, toDate, cancellationToken);
            return Ok(result);
        }

        [HttpGet("reception/daily")]
        public async Task<ActionResult<ReceptionDailySummaryReportDto>> GetReceptionDaily([FromQuery] DateTime? date, CancellationToken cancellationToken)
        {
            var result = await _reportService.GetReceptionDailySummaryAsync(date, cancellationToken);
            return Ok(result);
        }
    }
}
