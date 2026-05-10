using MedicalClinicSystem.Application.DTOs.Reports;
using MedicalClinicSystem.Application.Exceptions;
using MedicalClinicSystem.Application.Interfaces.Persistence;
using MedicalClinicSystem.Application.Services.Interfaces;
using MedicalClinicSystem.Domain.Enums;
using Microsoft.EntityFrameworkCore;

namespace MedicalClinicSystem.Application.Services.Implementations
{
    public class ReportService : IReportService
    {
        private readonly IApplicationDbContext _context;
        private readonly ICurrentUserContext _currentUser;

        public ReportService(IApplicationDbContext context, ICurrentUserContext currentUser)
        {
            _context = context;
            _currentUser = currentUser;
        }

        public async Task<PatientPrintableReportDto> GetPatientPrintableAsync(Guid patientId, CancellationToken cancellationToken = default)
        {
            var patient = await _context.Patients.FirstOrDefaultAsync(x => x.Id == patientId && !x.IsDeleted, cancellationToken);
            if (patient == null)
            {
                throw new NotFoundException("المريض غير موجود.");
            }

            var visitsQuery = _context.PatientVisits
                .Where(x => x.PatientId == patientId);
            visitsQuery = ApplyClinicScope(visitsQuery, x => x.ClinicId);

            var appointmentsQuery = _context.Appointments
                .Where(x => x.PatientId == patientId && !x.IsDeleted);
            appointmentsQuery = ApplyClinicScope(appointmentsQuery, x => x.ClinicId);

            var visits = await visitsQuery
                .Include(x => x.Clinic)
                .Include(x => x.Doctor)
                .OrderByDescending(x => x.VisitDate)
                .ToListAsync(cancellationToken);

            var appointments = await appointmentsQuery
                .Include(x => x.Clinic)
                .Include(x => x.Doctor)
                .OrderByDescending(x => x.AppointmentDate)
                .ThenBy(x => x.StartTime)
                .ToListAsync(cancellationToken);

            return new PatientPrintableReportDto
            {
                PatientId = patient.Id,
                PatientName = patient.FullName,
                PhoneNumber = patient.PhoneNumber,
                DateOfBirth = patient.DateOfBirth,
                Address = patient.Address,
                TotalAppointments = appointments.Count,
                TotalVisits = visits.Count,
                LastVisitDate = visits.FirstOrDefault()?.VisitDate,
                AppointmentsHistory = appointments.Select(x => new PatientReportAppointmentItemDto
                {
                    AppointmentId = x.Id,
                    AppointmentDate = x.AppointmentDate,
                    StartTime = x.StartTime.ToString(),
                    DoctorName = x.Doctor.FullName,
                    ClinicName = x.Clinic.ClinicName,
                    Status = x.Status.ToString()
                }).ToList(),
                VisitsHistory = visits.Select(x => new PatientReportVisitItemDto
                {
                    VisitId = x.Id,
                    VisitDate = x.VisitDate,
                    DoctorName = x.Doctor.FullName,
                    ClinicName = x.Clinic.ClinicName,
                    ChiefComplaint = x.ChiefComplaint,
                    Diagnosis = x.Diagnosis,
                    FollowUpDate = x.FollowUpDate
                }).ToList(),
                VisitsGroupedByClinic = visits
                    .GroupBy(x => new { x.ClinicId, x.Clinic.ClinicName })
                    .Select(g => new PatientClinicVisitGroupDto
                    {
                        ClinicId = g.Key.ClinicId,
                        ClinicName = g.Key.ClinicName,
                        VisitsCount = g.Count()
                    })
                    .OrderByDescending(x => x.VisitsCount)
                    .ToList()
            };
        }

        public async Task<DoctorPrintableReportDto> GetDoctorPrintableAsync(Guid doctorId, CancellationToken cancellationToken = default)
        {
            var doctor = await _context.Doctors
                .Include(x => x.Specialty)
                .Include(x => x.Clinic)
                .FirstOrDefaultAsync(x => x.Id == doctorId && !x.IsDeleted, cancellationToken);

            if (doctor == null)
            {
                throw new NotFoundException("الطبيب غير موجود.");
            }

            EnsureClinicAccess(doctor.ClinicId);

            var weekStart = DateTime.UtcNow.Date.AddDays(-(int)DateTime.UtcNow.DayOfWeek);
            var weekEnd = weekStart.AddDays(7);

            var appointmentsQuery = _context.Appointments.Where(x => x.DoctorId == doctorId && !x.IsDeleted);
            appointmentsQuery = ApplyClinicScope(appointmentsQuery, x => x.ClinicId);

            var visitsQuery = _context.PatientVisits.Where(x => x.DoctorId == doctorId);
            visitsQuery = ApplyClinicScope(visitsQuery, x => x.ClinicId);

            var schedules = await _context.DoctorSchedules
                .Where(x => x.DoctorId == doctorId && !x.IsDeleted)
                .OrderBy(x => x.DayOfWeek)
                .ToListAsync(cancellationToken);

            var appointmentsThisWeek = await appointmentsQuery
                .CountAsync(x => x.AppointmentDate >= weekStart && x.AppointmentDate < weekEnd, cancellationToken);

            var visits = await visitsQuery
                .Include(x => x.Clinic)
                .OrderByDescending(x => x.VisitDate)
                .ToListAsync(cancellationToken);

            var appointments = await appointmentsQuery
                .Include(x => x.Clinic)
                .ToListAsync(cancellationToken);

            return new DoctorPrintableReportDto
            {
                DoctorId = doctor.Id,
                DoctorName = doctor.FullName,
                SpecialtyName = doctor.Specialty.Name,
                ClinicName = doctor.Clinic.ClinicName,
                ExperienceYears = doctor.ExperienceYears,
                AppointmentsThisWeek = appointmentsThisWeek,
                TotalVisits = visits.Count,
                LastVisitDate = visits.FirstOrDefault()?.VisitDate,
                WeeklySchedule = schedules.Select(x => new DoctorScheduleReportItemDto
                {
                    DayOfWeek = (int)x.DayOfWeek,
                    StartTime = x.StartTime.ToString(),
                    EndTime = x.EndTime.ToString()
                }).ToList(),
                WorkloadByClinic = appointments
                    .GroupBy(x => new { x.ClinicId, x.Clinic.ClinicName })
                    .Select(g => new DoctorClinicWorkloadItemDto
                    {
                        ClinicId = g.Key.ClinicId,
                        ClinicName = g.Key.ClinicName,
                        AppointmentsCount = g.Count(),
                        VisitsCount = visits.Count(v => v.ClinicId == g.Key.ClinicId)
                    })
                    .OrderByDescending(x => x.AppointmentsCount + x.VisitsCount)
                    .ToList()
            };
        }

        public async Task<ClinicPrintableReportDto> GetClinicPrintableAsync(Guid clinicId, CancellationToken cancellationToken = default)
        {
            EnsureClinicAccess(clinicId);

            var clinic = await _context.Clinics.FirstOrDefaultAsync(x => x.Id == clinicId && !x.IsDeleted, cancellationToken);
            if (clinic == null)
            {
                throw new NotFoundException("العيادة غير موجودة.");
            }

            var today = DateTime.UtcNow.Date;
            var tomorrow = today.AddDays(1);

            var doctorsCount = await _context.Doctors.CountAsync(x => x.ClinicId == clinicId && !x.IsDeleted, cancellationToken);
            var appointmentsCount = await _context.Appointments.CountAsync(x => x.ClinicId == clinicId && !x.IsDeleted, cancellationToken);
            var visitsCount = await _context.PatientVisits.CountAsync(x => x.ClinicId == clinicId, cancellationToken);
            var appointmentsToday = await _context.Appointments.CountAsync(x => x.ClinicId == clinicId && x.AppointmentDate >= today && x.AppointmentDate < tomorrow && !x.IsDeleted, cancellationToken);
            var visitsToday = await _context.PatientVisits.CountAsync(x => x.ClinicId == clinicId && x.VisitDate >= today && x.VisitDate < tomorrow, cancellationToken);

            return new ClinicPrintableReportDto
            {
                ClinicId = clinic.Id,
                ClinicName = clinic.ClinicName,
                City = clinic.City,
                Address = clinic.Address,
                PhoneNumber = clinic.PhoneNumber,
                DoctorsCount = doctorsCount,
                AppointmentsCount = appointmentsCount,
                VisitsCount = visitsCount,
                AppointmentsToday = appointmentsToday,
                VisitsToday = visitsToday
            };
        }

        public async Task<List<NoShowAppointmentReportItemDto>> GetNoShowAppointmentsAsync(DateTime? fromDate, DateTime? toDate, CancellationToken cancellationToken = default)
        {
            var from = (fromDate ?? DateTime.UtcNow.Date.AddDays(-30)).Date;
            var toExclusive = (toDate ?? DateTime.UtcNow.Date).Date.AddDays(1);

            var query = _context.Appointments
                .Where(x =>
                    !x.IsDeleted &&
                    x.AppointmentDate >= from &&
                    x.AppointmentDate < toExclusive &&
                    x.Status == AppointmentStatus.Pending);

            query = ApplyClinicScope(query, x => x.ClinicId);

            var result = await query
                .Include(x => x.Patient)
                .Include(x => x.Doctor)
                .Include(x => x.Clinic)
                .OrderByDescending(x => x.AppointmentDate)
                .ThenBy(x => x.StartTime)
                .Select(x => new NoShowAppointmentReportItemDto
                {
                    AppointmentId = x.Id,
                    AppointmentDate = x.AppointmentDate,
                    StartTime = x.StartTime.ToString(),
                    DoctorId = x.DoctorId,
                    DoctorName = x.Doctor.FullName,
                    PatientId = x.PatientId,
                    PatientName = x.Patient.FullName,
                    ClinicId = x.ClinicId,
                    ClinicName = x.Clinic.ClinicName
                })
                .ToListAsync(cancellationToken);

            return result;
        }

        public async Task<List<FollowUpDueReportItemDto>> GetFollowUpDueAsync(DateTime? fromDate, DateTime? toDate, CancellationToken cancellationToken = default)
        {
            var from = (fromDate ?? DateTime.UtcNow.Date).Date;
            var toExclusive = (toDate ?? DateTime.UtcNow.Date.AddDays(7)).Date.AddDays(1);

            var query = _context.PatientVisits
                .Where(x => x.FollowUpDate.HasValue && x.FollowUpDate.Value >= from && x.FollowUpDate.Value < toExclusive);

            query = ApplyClinicScope(query, x => x.ClinicId);

            var result = await query
                .Include(x => x.Patient)
                .Include(x => x.Doctor)
                .Include(x => x.Clinic)
                .OrderBy(x => x.FollowUpDate)
                .Select(x => new FollowUpDueReportItemDto
                {
                    VisitId = x.Id,
                    VisitDate = x.VisitDate,
                    FollowUpDate = x.FollowUpDate!.Value,
                    PatientId = x.PatientId,
                    PatientName = x.Patient.FullName,
                    DoctorId = x.DoctorId,
                    DoctorName = x.Doctor.FullName,
                    ClinicId = x.ClinicId,
                    ClinicName = x.Clinic.ClinicName
                })
                .ToListAsync(cancellationToken);

            return result;
        }

        public async Task<ReceptionDailySummaryReportDto> GetReceptionDailySummaryAsync(DateTime? date, CancellationToken cancellationToken = default)
        {
            var day = (date ?? DateTime.UtcNow.Date).Date;
            var nextDay = day.AddDays(1);

            var query = _context.Appointments.Where(x => !x.IsDeleted && x.AppointmentDate >= day && x.AppointmentDate < nextDay);
            query = ApplyClinicScope(query, x => x.ClinicId);

            var visitsQuery = _context.PatientVisits.Where(x => x.VisitDate >= day && x.VisitDate < nextDay);
            visitsQuery = ApplyClinicScope(visitsQuery, x => x.ClinicId);

            var totalAppointments = await query.CountAsync(cancellationToken);
            var pending = await query.CountAsync(x => x.Status == AppointmentStatus.Pending, cancellationToken);
            var confirmed = await query.CountAsync(x => x.Status == AppointmentStatus.Confirmed, cancellationToken);
            var cancelled = await query.CountAsync(x => x.Status == AppointmentStatus.Cancelled, cancellationToken);
            var completed = await query.CountAsync(x => x.Status == AppointmentStatus.Completed, cancellationToken);
            var visitsCount = await visitsQuery.CountAsync(cancellationToken);

            return new ReceptionDailySummaryReportDto
            {
                Date = day,
                TotalAppointments = totalAppointments,
                PendingAppointments = pending,
                ConfirmedAppointments = confirmed,
                CancelledAppointments = cancelled,
                CompletedAppointments = completed,
                VisitsCount = visitsCount,
                NoShowCount = Math.Max(0, totalAppointments - completed - cancelled)
            };
        }

        private IQueryable<T> ApplyClinicScope<T>(IQueryable<T> query, System.Linq.Expressions.Expression<Func<T, Guid>> clinicSelector)
        {
            if (_currentUser.IsAdmin || !_currentUser.ClinicId.HasValue)
            {
                return query;
            }

            return query.Where(
                System.Linq.Expressions.Expression.Lambda<Func<T, bool>>(
                    System.Linq.Expressions.Expression.Equal(
                        clinicSelector.Body,
                        System.Linq.Expressions.Expression.Constant(_currentUser.ClinicId.Value)),
                    clinicSelector.Parameters));
        }

        private void EnsureClinicAccess(Guid clinicId)
        {
            if (_currentUser.IsAdmin || !_currentUser.ClinicId.HasValue)
            {
                return;
            }

            if (_currentUser.ClinicId.Value != clinicId)
            {
                throw new ForbiddenException("ليس لديك صلاحية للوصول إلى موارد خارج نطاق عيادتك.");
            }
        }
    }
}
