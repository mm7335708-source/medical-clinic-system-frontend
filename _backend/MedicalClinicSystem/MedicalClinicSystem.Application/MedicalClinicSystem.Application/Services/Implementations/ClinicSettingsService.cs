using AutoMapper;
using FluentValidation;
using MedicalClinicSystem.Application.DTOs.Audit;
using MedicalClinicSystem.Application.DTOs.Settings;
using MedicalClinicSystem.Application.Exceptions;
using MedicalClinicSystem.Application.Interfaces.Persistence;
using MedicalClinicSystem.Application.Services.Interfaces;
using MedicalClinicSystem.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using AppValidationException = MedicalClinicSystem.Application.Exceptions.ValidationException;

namespace MedicalClinicSystem.Application.Services.Implementations
{
    public class ClinicSettingsService : IClinicSettingsService
    {
        private readonly IApplicationDbContext _context;
        private readonly ICurrentUserContext _currentUser;
        private readonly IValidator<UpdateClinicSettingsRequestDto> _validator;
        private readonly IMapper _mapper;
        private readonly IAuditLogService _auditLogService;

        public ClinicSettingsService(
            IApplicationDbContext context,
            ICurrentUserContext currentUser,
            IValidator<UpdateClinicSettingsRequestDto> validator,
            IMapper mapper,
            IAuditLogService auditLogService)
        {
            _context = context;
            _currentUser = currentUser;
            _validator = validator;
            _mapper = mapper;
            _auditLogService = auditLogService;
        }

        public async Task<ClinicSettingsResponseDto> GetCurrentAsync(CancellationToken cancellationToken = default)
        {
            var scopedClinicId = _currentUser.ClinicId;

            var settings = await ResolveSettingsAsync(scopedClinicId, cancellationToken);
            return _mapper.Map<ClinicSettingsResponseDto>(settings);
        }

        public async Task<ClinicSettingsResponseDto> GetByClinicIdAsync(Guid clinicId, CancellationToken cancellationToken = default)
        {
            EnsureAdminOrSameClinic(clinicId);
            var settings = await ResolveSettingsAsync(clinicId, cancellationToken);
            return _mapper.Map<ClinicSettingsResponseDto>(settings);
        }

        public async Task<ClinicSettingsResponseDto> UpsertCurrentAsync(UpdateClinicSettingsRequestDto request, CancellationToken cancellationToken = default)
        {
            var validation = await _validator.ValidateAsync(request, cancellationToken);
            if (!validation.IsValid)
            {
                throw new AppValidationException(validation.Errors.Select(x => x.ErrorMessage));
            }

            var clinicId = _currentUser.ClinicId;
            if (!_currentUser.IsAdmin && !clinicId.HasValue)
            {
                throw new ForbiddenException("لا يمكن تحديث الإعدادات بدون نطاق عيادة.");
            }

            if (clinicId.HasValue)
            {
                var clinicExists = await _context.Clinics.AnyAsync(x => x.Id == clinicId.Value && !x.IsDeleted, cancellationToken);
                if (!clinicExists)
                {
                    throw new NotFoundException("العيادة الحالية غير موجودة.");
                }
            }

            var settings = await _context.ClinicSettings
                .FirstOrDefaultAsync(x => x.ClinicId == clinicId && !x.IsDeleted, cancellationToken);

            if (settings == null)
            {
                settings = new ClinicSetting
                {
                    ClinicId = clinicId
                };
                await _context.ClinicSettings.AddAsync(settings, cancellationToken);
            }

            settings.BusinessDisplayName = request.BusinessDisplayName.Trim();
            settings.LogoPath = string.IsNullOrWhiteSpace(request.LogoPath) ? null : request.LogoPath.Trim();
            settings.AppointmentSlotDurationMinutes = request.AppointmentSlotDurationMinutes;
            settings.DefaultWorkDays = request.DefaultWorkDays.Trim();
            settings.CancellationPolicyText = string.IsNullOrWhiteSpace(request.CancellationPolicyText) ? null : request.CancellationPolicyText.Trim();
            settings.ReportFooterText = string.IsNullOrWhiteSpace(request.ReportFooterText) ? null : request.ReportFooterText.Trim();
            settings.IsDemoMode = request.IsDemoMode;
            settings.UpdatedAt = DateTime.UtcNow;

            await _context.SaveChangesAsync(cancellationToken);

            await _auditLogService.RecordAsync(new CreateAuditLogRequestDto
            {
                Action = "SettingsUpdated",
                EntityName = "ClinicSettings",
                EntityId = settings.Id,
                ClinicId = settings.ClinicId,
                Details = "Clinic settings were updated."
            }, cancellationToken);

            return _mapper.Map<ClinicSettingsResponseDto>(settings);
        }

        private async Task<ClinicSetting> ResolveSettingsAsync(Guid? clinicId, CancellationToken cancellationToken)
        {
            var settings = await _context.ClinicSettings
                .FirstOrDefaultAsync(x => x.ClinicId == clinicId && !x.IsDeleted, cancellationToken);

            if (settings != null)
            {
                return settings;
            }

            return new ClinicSetting
            {
                ClinicId = clinicId,
                BusinessDisplayName = "مدار العيادة",
                LogoPath = null,
                AppointmentSlotDurationMinutes = 30,
                DefaultWorkDays = "0,1,2,3,4,5,6",
                CancellationPolicyText = "يمكن إلغاء الموعد قبل وقت كافٍ وفق سياسة العيادة.",
                ReportFooterText = "Madar ClinicOS",
                IsDemoMode = false
            };
        }

        private void EnsureAdminOrSameClinic(Guid clinicId)
        {
            if (_currentUser.IsAdmin)
            {
                return;
            }

            if (!_currentUser.ClinicId.HasValue || _currentUser.ClinicId.Value != clinicId)
            {
                throw new ForbiddenException("ليس لديك صلاحية للوصول إلى إعدادات عيادة أخرى.");
            }
        }
    }
}
