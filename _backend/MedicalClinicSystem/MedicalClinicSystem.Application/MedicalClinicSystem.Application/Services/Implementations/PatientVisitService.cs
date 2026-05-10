using AutoMapper;
using FluentValidation;
using MedicalClinicSystem.Application.DTOs.Audit;
using MedicalClinicSystem.Application.DTOs.Common;
using MedicalClinicSystem.Application.DTOs.PatientVisit;
using MedicalClinicSystem.Application.Exceptions;
using MedicalClinicSystem.Application.Interfaces.Persistence;
using MedicalClinicSystem.Application.Services.Interfaces;
using MedicalClinicSystem.Domain.Entities;
using MedicalClinicSystem.Domain.Enums;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using AppNotFoundException = MedicalClinicSystem.Application.Exceptions.NotFoundException;
using AppValidationException = MedicalClinicSystem.Application.Exceptions.ValidationException;

namespace MedicalClinicSystem.Application.Services.Implementations
{
    public class PatientVisitService : IPatientVisitService
    {
        private readonly IApplicationDbContext _context;
        private readonly IMapper _mapper;
        private readonly ILogger<PatientVisitService> _logger;
        private readonly IValidator<CreatePatientVisitRequestDto> _createValidator;
        private readonly IValidator<UpdatePatientVisitRequestDto> _updateValidator;
        private readonly ICurrentUserContext _currentUser;
        private readonly IAuditLogService _auditLogService;

        public PatientVisitService(
            IApplicationDbContext context,
            IMapper mapper,
            ILogger<PatientVisitService> logger,
            IValidator<CreatePatientVisitRequestDto> createValidator,
            IValidator<UpdatePatientVisitRequestDto> updateValidator,
            ICurrentUserContext currentUser,
            IAuditLogService auditLogService)
        {
            _context = context;
            _mapper = mapper;
            _logger = logger;
            _createValidator = createValidator;
            _updateValidator = updateValidator;
            _currentUser = currentUser;
            _auditLogService = auditLogService;
        }

        private static DateTime EnsureUtc(DateTime value) =>
            value.Kind switch
            {
                DateTimeKind.Utc => value,
                DateTimeKind.Local => value.ToUniversalTime(),
                _ => DateTime.SpecifyKind(value, DateTimeKind.Utc)
            };

        private static DateTime UtcStartOfDay(DateTime value) =>
            new(value.Year, value.Month, value.Day, 0, 0, 0, DateTimeKind.Utc);

        public async Task<PatientVisitResponseDto> CreateAsync(CreatePatientVisitRequestDto request)
        {
            var validationResult = await _createValidator.ValidateAsync(request);
            if (!validationResult.IsValid)
                throw new AppValidationException(validationResult.Errors.Select(e => e.ErrorMessage));

            await EnsureReferencesExistAsync(request.PatientId, request.DoctorId, request.ClinicId);
            EnsureClinicAccess(request.ClinicId);

            var appointment = await ValidateAppointmentAsync(
                request.AppointmentId,
                request.PatientId,
                request.DoctorId,
                request.ClinicId);

            var entity = _mapper.Map<PatientVisit>(request);
            entity.VisitDate = EnsureUtc(entity.VisitDate);
            entity.FollowUpDate = entity.FollowUpDate.HasValue ? EnsureUtc(entity.FollowUpDate.Value) : null;

            await _context.PatientVisits.AddAsync(entity);

            if (appointment != null)
            {
                appointment.Status = AppointmentStatus.Completed;
                appointment.UpdatedAt = DateTime.UtcNow;
            }

            await _context.SaveChangesAsync(CancellationToken.None);
            await _auditLogService.RecordAsync(new CreateAuditLogRequestDto
            {
                Action = "PatientVisitCreated",
                EntityName = "PatientVisit",
                EntityId = entity.Id,
                ClinicId = entity.ClinicId
            }, CancellationToken.None);

            _logger.LogInformation("تم إنشاء سجل زيارة جديد بنجاح. VisitId: {VisitId}", entity.Id);

            return await GetByIdAsync(entity.Id);
        }

        public async Task<PatientVisitResponseDto> UpdateAsync(Guid id, UpdatePatientVisitRequestDto request)
        {
            var validationResult = await _updateValidator.ValidateAsync(request);
            if (!validationResult.IsValid)
                throw new AppValidationException(validationResult.Errors.Select(e => e.ErrorMessage));

            var entity = await _context.PatientVisits
                .FirstOrDefaultAsync(x => x.Id == id);

            if (entity == null)
                throw new AppNotFoundException("لم يتم العثور على سجل الزيارة.");

            EnsureClinicAccess(entity.ClinicId);

            if (entity.AppointmentId.HasValue)
                throw new AppValidationException(new[] { "لا يمكن تعديل سجل زيارة مرتبط بموعد." });

            await EnsureReferencesExistAsync(request.PatientId, request.DoctorId, request.ClinicId);
            EnsureClinicAccess(request.ClinicId);

            var appointment = await ValidateAppointmentAsync(
                request.AppointmentId,
                request.PatientId,
                request.DoctorId,
                request.ClinicId,
                id);

            entity.PatientId = request.PatientId;
            entity.DoctorId = request.DoctorId;
            entity.ClinicId = request.ClinicId;
            entity.AppointmentId = request.AppointmentId;
            entity.VisitDate = EnsureUtc(request.VisitDate);
            entity.ChiefComplaint = request.ChiefComplaint;
            entity.Diagnosis = request.Diagnosis;
            entity.TreatmentPlan = request.TreatmentPlan;
            entity.Prescription = request.Prescription;
            entity.Notes = request.Notes;
            entity.FollowUpDate = request.FollowUpDate.HasValue ? EnsureUtc(request.FollowUpDate.Value) : null;

            if (appointment != null)
            {
                appointment.Status = AppointmentStatus.Completed;
                appointment.UpdatedAt = DateTime.UtcNow;
            }

            await _context.SaveChangesAsync(CancellationToken.None);
            await _auditLogService.RecordAsync(new CreateAuditLogRequestDto
            {
                Action = "PatientVisitUpdated",
                EntityName = "PatientVisit",
                EntityId = entity.Id,
                ClinicId = entity.ClinicId
            }, CancellationToken.None);

            _logger.LogInformation("تم تحديث سجل الزيارة بنجاح. VisitId: {VisitId}", entity.Id);

            return await GetByIdAsync(entity.Id);
        }

        public async Task<PatientVisitResponseDto> GetByIdAsync(Guid id)
        {
            var entity = await BuildQuery()
                .FirstOrDefaultAsync(x => x.Id == id);

            if (entity == null)
                throw new AppNotFoundException("لم يتم العثور على سجل الزيارة.");

            EnsureClinicAccess(entity.ClinicId);

            return _mapper.Map<PatientVisitResponseDto>(entity);
        }

        public async Task<IEnumerable<PatientVisitResponseDto>> GetByPatientIdAsync(Guid patientId)
        {
            var visits = await ApplyClinicScope(BuildQuery())
                .Where(x => x.PatientId == patientId)
                .OrderByDescending(x => x.VisitDate)
                .ToListAsync();

            return _mapper.Map<IEnumerable<PatientVisitResponseDto>>(visits);
        }

        public async Task<IEnumerable<PatientVisitResponseDto>> GetByDoctorIdAsync(Guid doctorId)
        {
            var visits = await ApplyClinicScope(BuildQuery())
                .Where(x => x.DoctorId == doctorId)
                .OrderByDescending(x => x.VisitDate)
                .ToListAsync();

            return _mapper.Map<IEnumerable<PatientVisitResponseDto>>(visits);
        }

        public async Task<IEnumerable<PatientVisitResponseDto>> GetByClinicIdAsync(Guid clinicId)
        {
            EnsureClinicAccess(clinicId);
            var visits = await ApplyClinicScope(BuildQuery())
                .Where(x => x.ClinicId == clinicId)
                .OrderByDescending(x => x.VisitDate)
                .ToListAsync();

            return _mapper.Map<IEnumerable<PatientVisitResponseDto>>(visits);
        }

        public async Task<IEnumerable<PatientVisitResponseDto>> GetByDateRangeAsync(DateTime fromDate, DateTime toDate)
        {
            var from = UtcStartOfDay(EnsureUtc(fromDate));
            var toExclusive = UtcStartOfDay(EnsureUtc(toDate)).AddDays(1);

            var visits = await ApplyClinicScope(BuildQuery())
                .Where(x => x.VisitDate >= from && x.VisitDate < toExclusive)
                .OrderByDescending(x => x.VisitDate)
                .ToListAsync();

            return _mapper.Map<IEnumerable<PatientVisitResponseDto>>(visits);
        }

        public async Task<IEnumerable<PatientVisitResponseDto>> GetTodayVisitsAsync()
        {
            var today = UtcStartOfDay(DateTime.UtcNow);
            var tomorrow = today.AddDays(1);

            var visits = await ApplyClinicScope(BuildQuery())
                .Where(x => x.VisitDate >= today && x.VisitDate < tomorrow)
                .OrderByDescending(x => x.VisitDate)
                .ToListAsync();

            return _mapper.Map<IEnumerable<PatientVisitResponseDto>>(visits);
        }

        public async Task<PagedResultDto<PatientVisitResponseDto>> GetPagedAsync(PaginationRequestDto request)
        {
            var pageNumber = request.PageNumber <= 0 ? 1 : request.PageNumber;
            var pageSize = request.PageSize <= 0 ? 10 : request.PageSize;

            var query = ApplyClinicScope(BuildQuery())
                .OrderByDescending(x => x.VisitDate);

            var totalCount = await query.CountAsync();

            var items = await query
                .Skip((pageNumber - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();

            return new PagedResultDto<PatientVisitResponseDto>
            {
                Items = _mapper.Map<List<PatientVisitResponseDto>>(items),
                TotalCount = totalCount,
                PageNumber = pageNumber,
                PageSize = pageSize,
                TotalPages = (int)Math.Ceiling((double)totalCount / pageSize)
            };
        }

        public async Task<PagedResultDto<PatientVisitResponseDto>> GetFilteredPagedAsync(PatientVisitFilterRequestDto request)
        {
            var pageNumber = request.PageNumber <= 0 ? 1 : request.PageNumber;
            var pageSize = request.PageSize <= 0 ? 10 : request.PageSize;

            var query = ApplyClinicScope(BuildQuery()).AsQueryable();

            if (request.PatientId.HasValue)
                query = query.Where(x => x.PatientId == request.PatientId.Value);

            if (request.DoctorId.HasValue)
                query = query.Where(x => x.DoctorId == request.DoctorId.Value);

            if (request.ClinicId.HasValue)
            {
                EnsureClinicAccess(request.ClinicId.Value);
                query = query.Where(x => x.ClinicId == request.ClinicId.Value);
            }

            if (request.AppointmentId.HasValue)
                query = query.Where(x => x.AppointmentId == request.AppointmentId.Value);

            if (request.FromDate.HasValue)
            {
                var from = UtcStartOfDay(EnsureUtc(request.FromDate.Value));
                query = query.Where(x => x.VisitDate >= from);
            }

            if (request.ToDate.HasValue)
            {
                var toExclusive = UtcStartOfDay(EnsureUtc(request.ToDate.Value)).AddDays(1);
                query = query.Where(x => x.VisitDate < toExclusive);
            }

            if (!string.IsNullOrWhiteSpace(request.ChiefComplaint))
            {
                var chiefComplaint = request.ChiefComplaint.Trim().ToLower();
                query = query.Where(x => x.ChiefComplaint.ToLower().Contains(chiefComplaint));
            }

            if (!string.IsNullOrWhiteSpace(request.Diagnosis))
            {
                var diagnosis = request.Diagnosis.Trim().ToLower();
                query = query.Where(x => x.Diagnosis != null && x.Diagnosis.ToLower().Contains(diagnosis));
            }

            query = query.OrderByDescending(x => x.VisitDate);

            var totalCount = await query.CountAsync();

            var items = await query
                .Skip((pageNumber - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();

            return new PagedResultDto<PatientVisitResponseDto>
            {
                Items = _mapper.Map<List<PatientVisitResponseDto>>(items),
                TotalCount = totalCount,
                PageNumber = pageNumber,
                PageSize = pageSize,
                TotalPages = (int)Math.Ceiling((double)totalCount / pageSize)
            };
        }

        public async Task DeleteAsync(Guid id)
        {
            var entity = await _context.PatientVisits
                .FirstOrDefaultAsync(x => x.Id == id);

            if (entity == null)
                throw new AppNotFoundException("لم يتم العثور على سجل الزيارة.");

            EnsureClinicAccess(entity.ClinicId);

            if (entity.AppointmentId.HasValue)
                throw new AppValidationException(new[] { "لا يمكن حذف سجل زيارة مرتبط بموعد." });

            entity.IsDeleted = true;
            entity.IsActive = false;
            entity.DeletedAt = DateTime.UtcNow;
            entity.UpdatedAt = DateTime.UtcNow;
            await _context.SaveChangesAsync(CancellationToken.None);
            await _auditLogService.RecordAsync(new CreateAuditLogRequestDto
            {
                Action = "PatientVisitDeleted",
                EntityName = "PatientVisit",
                EntityId = entity.Id,
                ClinicId = entity.ClinicId
            }, CancellationToken.None);

            _logger.LogInformation("تم حذف سجل الزيارة بنجاح. VisitId: {VisitId}", id);
        }

        private IQueryable<PatientVisit> BuildQuery()
        {
            return _context.PatientVisits
                .Include(x => x.Patient)
                .Include(x => x.Doctor)
                .Include(x => x.Clinic);
        }

        private async Task EnsureReferencesExistAsync(Guid patientId, Guid doctorId, Guid clinicId)
        {
            var patientExists = await _context.Patients.AnyAsync(x => x.Id == patientId);
            if (!patientExists)
                throw new AppNotFoundException("المريض غير موجود.");

            var doctor = await _context.Doctors.FirstOrDefaultAsync(x => x.Id == doctorId);
            if (doctor == null)
                throw new AppNotFoundException("الطبيب غير موجود.");

            var clinicExists = await _context.Clinics.AnyAsync(x => x.Id == clinicId);
            if (!clinicExists)
                throw new AppNotFoundException("العيادة غير موجودة.");

            if (doctor.ClinicId != clinicId)
                throw new AppValidationException(new[] { "الطبيب المحدد لا ينتمي إلى هذه العيادة." });
        }

        private async Task<Appointment?> ValidateAppointmentAsync(
            Guid? appointmentId,
            Guid patientId,
            Guid doctorId,
            Guid clinicId,
            Guid? currentVisitId = null)
        {
            if (!appointmentId.HasValue)
                return null;

            var appointment = await _context.Appointments
                .FirstOrDefaultAsync(x => x.Id == appointmentId.Value && !x.IsDeleted);

            if (appointment == null)
                throw new AppNotFoundException("الموعد غير موجود.");

            if (appointment.PatientId != patientId)
                throw new AppValidationException(new[] { "الموعد المحدد لا يعود إلى هذا المريض." });

            if (appointment.DoctorId != doctorId)
                throw new AppValidationException(new[] { "الموعد المحدد لا يعود إلى هذا الطبيب." });

            if (appointment.ClinicId != clinicId)
                throw new AppValidationException(new[] { "الموعد المحدد لا يعود إلى هذه العيادة." });

            if (appointment.Status == AppointmentStatus.Cancelled)
                throw new AppValidationException(new[] { "لا يمكن إنشاء زيارة لموعد ملغي." });

            if (appointment.Status == AppointmentStatus.Completed)
                throw new AppValidationException(new[] { "لا يمكن إنشاء زيارة لموعد مكتمل مسبقًا." });

            var existingVisit = await _context.PatientVisits
                .FirstOrDefaultAsync(x => x.AppointmentId == appointmentId.Value);

            if (existingVisit != null && existingVisit.Id != currentVisitId)
                throw new AppValidationException(new[] { "هذا الموعد مرتبط مسبقًا بسجل زيارة آخر." });

            return appointment;
        }

        private IQueryable<PatientVisit> ApplyClinicScope(IQueryable<PatientVisit> query)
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
                throw new ForbiddenException("ليس لديك صلاحية للوصول إلى زيارة خارج نطاق عيادتك.");
            }
        }
    }
}
