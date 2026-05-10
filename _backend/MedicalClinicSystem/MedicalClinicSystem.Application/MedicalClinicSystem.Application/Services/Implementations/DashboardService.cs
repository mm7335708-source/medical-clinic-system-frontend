using MedicalClinicSystem.Application.DTOs.Dashboard;
using MedicalClinicSystem.Application.Exceptions;
using MedicalClinicSystem.Application.Interfaces.Persistence;
using MedicalClinicSystem.Application.Services.Interfaces;
using MedicalClinicSystem.Domain.Entities;
using MedicalClinicSystem.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;

namespace MedicalClinicSystem.Application.Services.Implementations
{
    public class DashboardService : IDashboardService
    {
        private readonly IApplicationDbContext _context;
        private readonly ILogger<DashboardService> _logger;
        private readonly ICurrentUserContext _currentUser;

        public DashboardService(
            IApplicationDbContext context,
            ILogger<DashboardService> logger,
            ICurrentUserContext currentUser)
        {
            _context = context;
            _logger = logger;
            _currentUser = currentUser;
        }

        private static DateTime UtcStartOfDay(DateTime utcNow) =>
            new(utcNow.Year, utcNow.Month, utcNow.Day, 0, 0, 0, DateTimeKind.Utc);

        private static DateTime UtcStartOfMonth(DateTime utcDay) =>
            new(utcDay.Year, utcDay.Month, 1, 0, 0, 0, DateTimeKind.Utc);

        public async Task<DashboardSummaryResponseDto> GetSummaryAsync()
        {
            var today = UtcStartOfDay(DateTime.UtcNow);
            var tomorrow = today.AddDays(1);
            var weekStart = today.AddDays(-(int)today.DayOfWeek);
            var monthStart = UtcStartOfMonth(today);

            var appointments = ApplyClinicScope(_context.Appointments.Where(x => !x.IsDeleted));
            var visits = ApplyClinicScope(_context.PatientVisits.AsQueryable());
            var doctors = ApplyClinicScope(_context.Doctors.Where(x => !x.IsDeleted));

            var totalClinics = _currentUser.IsAdmin
                ? await _context.Clinics.CountAsync(x => !x.IsDeleted)
                : (_currentUser.ClinicId.HasValue ? 1 : 0);

            var totalDoctors = await doctors.CountAsync();
            var totalPatients = await appointments.Select(x => x.PatientId).Distinct().CountAsync();
            var totalAppointments = await appointments.CountAsync();

            var todayAppointments = await appointments.CountAsync(x => x.AppointmentDate >= today && x.AppointmentDate < tomorrow);
            var pendingAppointments = await appointments.CountAsync(x => x.Status == AppointmentStatus.Pending);
            var confirmedAppointments = await appointments.CountAsync(x => x.Status == AppointmentStatus.Confirmed);
            var cancelledAppointments = await appointments.CountAsync(x => x.Status == AppointmentStatus.Cancelled);
            var completedAppointments = await appointments.CountAsync(x => x.Status == AppointmentStatus.Completed);

            var totalVisits = await visits.CountAsync();
            var todayVisits = await visits.CountAsync(x => x.VisitDate >= today && x.VisitDate < tomorrow);
            var thisWeekVisits = await visits.CountAsync(x => x.VisitDate >= weekStart);
            var thisMonthVisits = await visits.CountAsync(x => x.VisitDate >= monthStart);

            _logger.LogInformation("Dashboard summary retrieved successfully.");

            return new DashboardSummaryResponseDto
            {
                TotalClinics = totalClinics,
                TotalDoctors = totalDoctors,
                TotalPatients = totalPatients,
                TotalAppointments = totalAppointments,
                TodayAppointments = todayAppointments,
                PendingAppointments = pendingAppointments,
                ConfirmedAppointments = confirmedAppointments,
                CancelledAppointments = cancelledAppointments,
                CompletedAppointments = completedAppointments,
                TotalVisits = totalVisits,
                TodayVisits = todayVisits,
                ThisWeekVisits = thisWeekVisits,
                ThisMonthVisits = thisMonthVisits
            };
        }

        public async Task<List<TodayAppointmentResponseDto>> GetTodayAppointmentsAsync()
        {
            var today = UtcStartOfDay(DateTime.UtcNow);
            var tomorrow = today.AddDays(1);

            var appointments = await ApplyClinicScope(_context.Appointments)
                .Where(x => !x.IsDeleted && x.AppointmentDate >= today && x.AppointmentDate < tomorrow)
                .Include(x => x.Doctor)
                .Include(x => x.Patient)
                .Include(x => x.Clinic)
                .OrderBy(x => x.StartTime)
                .ToListAsync();

            return appointments.Select(x => new TodayAppointmentResponseDto
            {
                AppointmentId = x.Id,
                DoctorName = x.Doctor?.FullName ?? "N/A",
                PatientName = x.Patient?.FullName ?? "N/A",
                ClinicName = x.Clinic?.ClinicName ?? "N/A",
                StartTime = x.StartTime.ToString(),
                Status = x.Status,
                Notes = x.Notes
            }).ToList();
        }

        public async Task<List<TodayAppointmentsByStatusResponseDto>> GetTodayAppointmentsByStatusAsync()
        {
            var today = UtcStartOfDay(DateTime.UtcNow);
            var tomorrow = today.AddDays(1);

            return await ApplyClinicScope(_context.Appointments)
                .Where(x => !x.IsDeleted && x.AppointmentDate >= today && x.AppointmentDate < tomorrow)
                .GroupBy(x => x.Status)
                .Select(g => new TodayAppointmentsByStatusResponseDto
                {
                    Status = g.Key,
                    Count = g.Count()
                })
                .OrderBy(x => x.Status)
                .ToListAsync();
        }

        public async Task<DoctorSummaryResponseDto> GetDoctorSummaryAsync(Guid doctorId)
        {
            var doctor = await ApplyClinicScope(_context.Doctors)
                .FirstOrDefaultAsync(x => x.Id == doctorId && !x.IsDeleted);

            if (doctor == null)
            {
                throw new NotFoundException("الطبيب غير موجود.");
            }

            var today = UtcStartOfDay(DateTime.UtcNow);
            var tomorrow = today.AddDays(1);
            var appointments = ApplyClinicScope(_context.Appointments.Where(x => !x.IsDeleted && x.DoctorId == doctorId));

            return new DoctorSummaryResponseDto
            {
                DoctorId = doctor.Id,
                DoctorName = doctor.FullName,
                TotalAppointments = await appointments.CountAsync(),
                TodayAppointments = await appointments.CountAsync(x => x.AppointmentDate >= today && x.AppointmentDate < tomorrow),
                PendingAppointments = await appointments.CountAsync(x => x.Status == AppointmentStatus.Pending),
                ConfirmedAppointments = await appointments.CountAsync(x => x.Status == AppointmentStatus.Confirmed),
                CancelledAppointments = await appointments.CountAsync(x => x.Status == AppointmentStatus.Cancelled),
                CompletedAppointments = await appointments.CountAsync(x => x.Status == AppointmentStatus.Completed)
            };
        }

        public async Task<List<UpcomingAppointmentResponseDto>> GetUpcomingAppointmentsAsync(int count = 5)
        {
            var today = UtcStartOfDay(DateTime.UtcNow);
            var tomorrow = today.AddDays(1);
            var nowTime = DateTime.UtcNow.TimeOfDay;

            var appointments = await ApplyClinicScope(_context.Appointments)
                .Where(x =>
                    !x.IsDeleted &&
                    x.Status != AppointmentStatus.Cancelled &&
                    (x.AppointmentDate >= tomorrow ||
                     (x.AppointmentDate >= today && x.AppointmentDate < tomorrow && x.StartTime >= nowTime)))
                .Include(x => x.Doctor)
                .Include(x => x.Patient)
                .Include(x => x.Clinic)
                .OrderBy(x => x.AppointmentDate)
                .ThenBy(x => x.StartTime)
                .Take(count)
                .ToListAsync();

            return appointments.Select(x => new UpcomingAppointmentResponseDto
            {
                AppointmentId = x.Id,
                AppointmentDate = x.AppointmentDate,
                StartTime = x.StartTime.ToString(),
                DoctorName = x.Doctor?.FullName ?? "N/A",
                PatientName = x.Patient?.FullName ?? "N/A",
                ClinicName = x.Clinic?.ClinicName ?? "N/A",
                Status = x.Status
            }).ToList();
        }

        public async Task<List<BusyDoctorTodayResponseDto>> GetBusyDoctorsTodayAsync(int count = 5)
        {
            var today = UtcStartOfDay(DateTime.UtcNow);
            var tomorrow = today.AddDays(1);

            return await ApplyClinicScope(_context.Appointments)
                .Where(x => !x.IsDeleted && x.AppointmentDate >= today && x.AppointmentDate < tomorrow)
                .Include(x => x.Doctor)
                .GroupBy(x => new { x.DoctorId, x.Doctor.FullName })
                .Select(g => new BusyDoctorTodayResponseDto
                {
                    DoctorId = g.Key.DoctorId,
                    DoctorName = g.Key.FullName,
                    AppointmentsCount = g.Count()
                })
                .OrderByDescending(x => x.AppointmentsCount)
                .ThenBy(x => x.DoctorName)
                .Take(count)
                .ToListAsync();
        }

        public async Task<DailyPerformanceResponseDto> GetDailyPerformanceAsync()
        {
            var today = UtcStartOfDay(DateTime.UtcNow);
            var tomorrow = today.AddDays(1);

            var appointments = ApplyClinicScope(_context.Appointments.Where(x => !x.IsDeleted && x.AppointmentDate >= today && x.AppointmentDate < tomorrow));
            var visits = ApplyClinicScope(_context.PatientVisits.Where(x => x.VisitDate >= today && x.VisitDate < tomorrow));

            var todayAppointments = await appointments.CountAsync();
            var completedTodayAppointments = await appointments.CountAsync(x => x.Status == AppointmentStatus.Completed);
            var cancelledTodayAppointments = await appointments.CountAsync(x => x.Status == AppointmentStatus.Cancelled);
            var todayVisits = await visits.CountAsync();

            var unattendedAppointments = Math.Max(0, todayAppointments - completedTodayAppointments - cancelledTodayAppointments);
            var completionRate = todayAppointments > 0 ? Math.Round((decimal)completedTodayAppointments / todayAppointments * 100, 2) : 0;
            var visitConversionRate = todayAppointments > 0 ? Math.Round((decimal)todayVisits / todayAppointments * 100, 2) : 0;

            return new DailyPerformanceResponseDto
            {
                TodayAppointments = todayAppointments,
                CompletedTodayAppointments = completedTodayAppointments,
                CancelledTodayAppointments = cancelledTodayAppointments,
                TodayVisits = todayVisits,
                UnattendedAppointments = unattendedAppointments,
                CompletionRate = completionRate,
                VisitConversionRate = visitConversionRate
            };
        }

        public async Task<List<TodayPatientVisitResponseDto>> GetTodayVisitsAsync()
        {
            var today = UtcStartOfDay(DateTime.UtcNow);
            var tomorrow = today.AddDays(1);

            var visits = await ApplyClinicScope(_context.PatientVisits)
                .Where(x => x.VisitDate >= today && x.VisitDate < tomorrow)
                .Include(x => x.Patient)
                .Include(x => x.Doctor)
                .Include(x => x.Clinic)
                .OrderByDescending(x => x.VisitDate)
                .ToListAsync();

            return visits.Select(x => new TodayPatientVisitResponseDto
            {
                VisitId = x.Id,
                PatientId = x.PatientId,
                PatientName = x.Patient?.FullName ?? "غير متوفر",
                DoctorId = x.DoctorId,
                DoctorName = x.Doctor?.FullName ?? "غير متوفر",
                ClinicId = x.ClinicId,
                ClinicName = x.Clinic?.ClinicName ?? "غير متوفر",
                VisitDate = x.VisitDate,
                ChiefComplaint = x.ChiefComplaint,
                Diagnosis = x.Diagnosis,
                Notes = x.Notes
            }).ToList();
        }

        public async Task<List<ClinicActivityResponseDto>> GetClinicsActivityAsync()
        {
            return await ApplyClinicScope(_context.Appointments.Where(x => !x.IsDeleted))
                .Include(x => x.Clinic)
                .GroupBy(x => new { x.ClinicId, x.Clinic.ClinicName })
                .Select(g => new ClinicActivityResponseDto
                {
                    ClinicId = g.Key.ClinicId,
                    ClinicName = g.Key.ClinicName,
                    AppointmentsCount = g.Count()
                })
                .OrderByDescending(x => x.AppointmentsCount)
                .ThenBy(x => x.ClinicName)
                .ToListAsync();
        }

        public async Task<DoctorVisitsSummaryResponseDto> GetDoctorVisitsSummaryAsync(Guid doctorId)
        {
            var doctor = await ApplyClinicScope(_context.Doctors.Where(x => !x.IsDeleted))
                .FirstOrDefaultAsync(x => x.Id == doctorId);
            if (doctor == null)
            {
                throw new NotFoundException("الطبيب غير موجود.");
            }

            var today = UtcStartOfDay(DateTime.UtcNow);
            var tomorrow = today.AddDays(1);
            var weekStart = today.AddDays(-(int)today.DayOfWeek);
            var monthStart = UtcStartOfMonth(today);

            var visits = ApplyClinicScope(_context.PatientVisits.Where(x => x.DoctorId == doctorId));

            return new DoctorVisitsSummaryResponseDto
            {
                DoctorId = doctor.Id,
                DoctorName = doctor.FullName,
                TotalVisits = await visits.CountAsync(),
                TodayVisits = await visits.CountAsync(x => x.VisitDate >= today && x.VisitDate < tomorrow),
                ThisWeekVisits = await visits.CountAsync(x => x.VisitDate >= weekStart),
                ThisMonthVisits = await visits.CountAsync(x => x.VisitDate >= monthStart)
            };
        }

        public async Task<ClinicVisitsSummaryResponseDto> GetClinicVisitsSummaryAsync(Guid clinicId)
        {
            EnsureClinicAccess(clinicId);

            var clinic = await _context.Clinics.FirstOrDefaultAsync(x => x.Id == clinicId && !x.IsDeleted);
            if (clinic == null)
            {
                throw new NotFoundException("العيادة غير موجودة.");
            }

            var today = UtcStartOfDay(DateTime.UtcNow);
            var tomorrow = today.AddDays(1);
            var weekStart = today.AddDays(-(int)today.DayOfWeek);
            var monthStart = UtcStartOfMonth(today);
            var visits = ApplyClinicScope(_context.PatientVisits.Where(x => x.ClinicId == clinicId));

            return new ClinicVisitsSummaryResponseDto
            {
                ClinicId = clinic.Id,
                ClinicName = clinic.ClinicName,
                TotalVisits = await visits.CountAsync(),
                TodayVisits = await visits.CountAsync(x => x.VisitDate >= today && x.VisitDate < tomorrow),
                ThisWeekVisits = await visits.CountAsync(x => x.VisitDate >= weekStart),
                ThisMonthVisits = await visits.CountAsync(x => x.VisitDate >= monthStart)
            };
        }

        public async Task<VisitsSummaryResponseDto> GetVisitsSummaryAsync()
        {
            var today = UtcStartOfDay(DateTime.UtcNow);
            var tomorrow = today.AddDays(1);
            var weekStart = today.AddDays(-(int)today.DayOfWeek);
            var monthStart = UtcStartOfMonth(today);
            var visits = ApplyClinicScope(_context.PatientVisits.AsQueryable());

            return new VisitsSummaryResponseDto
            {
                TotalVisits = await visits.CountAsync(),
                TodayVisits = await visits.CountAsync(x => x.VisitDate >= today && x.VisitDate < tomorrow),
                ThisWeekVisits = await visits.CountAsync(x => x.VisitDate >= weekStart),
                ThisMonthVisits = await visits.CountAsync(x => x.VisitDate >= monthStart)
            };
        }

        public async Task<AppointmentsVsVisitsResponseDto> GetAppointmentsVsVisitsAsync()
        {
            var today = UtcStartOfDay(DateTime.UtcNow);
            var tomorrow = today.AddDays(1);
            var appointments = ApplyClinicScope(_context.Appointments.Where(x => !x.IsDeleted));
            var visits = ApplyClinicScope(_context.PatientVisits.AsQueryable());

            return new AppointmentsVsVisitsResponseDto
            {
                TotalAppointments = await appointments.CountAsync(),
                TotalVisits = await visits.CountAsync(),
                TodayAppointments = await appointments.CountAsync(x => x.AppointmentDate >= today && x.AppointmentDate < tomorrow),
                TodayVisits = await visits.CountAsync(x => x.VisitDate >= today && x.VisitDate < tomorrow),
                CompletedAppointments = await appointments.CountAsync(x => x.Status == AppointmentStatus.Completed),
                CancelledAppointments = await appointments.CountAsync(x => x.Status == AppointmentStatus.Cancelled)
            };
        }

        public async Task<List<BusyClinicTodayResponseDto>> GetBusyClinicsTodayAsync(int count = 5)
        {
            var today = UtcStartOfDay(DateTime.UtcNow);
            var tomorrow = today.AddDays(1);

            return await ApplyClinicScope(_context.PatientVisits)
                .Where(x => x.VisitDate >= today && x.VisitDate < tomorrow)
                .Include(x => x.Clinic)
                .GroupBy(x => new { x.ClinicId, x.Clinic.ClinicName })
                .Select(g => new BusyClinicTodayResponseDto
                {
                    ClinicId = g.Key.ClinicId,
                    ClinicName = g.Key.ClinicName,
                    VisitsCount = g.Count()
                })
                .OrderByDescending(x => x.VisitsCount)
                .ThenBy(x => x.ClinicName)
                .Take(count)
                .ToListAsync();
        }

        private IQueryable<Appointment> ApplyClinicScope(IQueryable<Appointment> query)
        {
            if (_currentUser.IsAdmin || !_currentUser.ClinicId.HasValue)
            {
                return query;
            }

            return query.Where(x => x.ClinicId == _currentUser.ClinicId.Value);
        }

        private IQueryable<PatientVisit> ApplyClinicScope(IQueryable<PatientVisit> query)
        {
            if (_currentUser.IsAdmin || !_currentUser.ClinicId.HasValue)
            {
                return query;
            }

            return query.Where(x => x.ClinicId == _currentUser.ClinicId.Value);
        }

        private IQueryable<Doctor> ApplyClinicScope(IQueryable<Doctor> query)
        {
            if (_currentUser.IsAdmin || !_currentUser.ClinicId.HasValue)
            {
                return query;
            }

            return query.Where(x => x.ClinicId == _currentUser.ClinicId.Value);
        }

        private void EnsureClinicAccess(Guid clinicId)
        {
            if (_currentUser.IsAdmin || !_currentUser.ClinicId.HasValue)
            {
                return;
            }

            if (_currentUser.ClinicId.Value != clinicId)
            {
                throw new ForbiddenException("ليس لديك صلاحية للوصول إلى بيانات عيادة أخرى.");
            }
        }
    }
}
