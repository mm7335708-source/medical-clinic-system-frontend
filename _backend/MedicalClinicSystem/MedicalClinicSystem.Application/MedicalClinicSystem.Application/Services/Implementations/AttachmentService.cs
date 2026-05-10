using AutoMapper;
using FluentValidation;
using MedicalClinicSystem.Application.DTOs.Attachment;
using MedicalClinicSystem.Application.DTOs.Audit;
using MedicalClinicSystem.Application.Exceptions;
using MedicalClinicSystem.Application.Interfaces.Persistence;
using MedicalClinicSystem.Application.Services.Interfaces;
using MedicalClinicSystem.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using AppValidationException = MedicalClinicSystem.Application.Exceptions.ValidationException;

namespace MedicalClinicSystem.Application.Services.Implementations
{
    public class AttachmentService : IAttachmentService
    {
        private readonly IApplicationDbContext _context;
        private readonly IValidator<UploadAttachmentRequestDto> _uploadValidator;
        private readonly IFileStorageService _fileStorageService;
        private readonly ICurrentUserContext _currentUser;
        private readonly IAuditLogService _auditLogService;
        private readonly IMapper _mapper;

        public AttachmentService(
            IApplicationDbContext context,
            IValidator<UploadAttachmentRequestDto> uploadValidator,
            IFileStorageService fileStorageService,
            ICurrentUserContext currentUser,
            IAuditLogService auditLogService,
            IMapper mapper)
        {
            _context = context;
            _uploadValidator = uploadValidator;
            _fileStorageService = fileStorageService;
            _currentUser = currentUser;
            _auditLogService = auditLogService;
            _mapper = mapper;
        }

        public Task<List<AttachmentResponseDto>> GetByPatientIdAsync(Guid patientId, CancellationToken cancellationToken = default) =>
            GetByParentAsync(patientId, null, cancellationToken);

        public Task<List<AttachmentResponseDto>> GetByPatientVisitIdAsync(Guid patientVisitId, CancellationToken cancellationToken = default) =>
            GetByParentAsync(null, patientVisitId, cancellationToken);

        public async Task<AttachmentResponseDto> UploadForPatientAsync(Guid patientId, UploadAttachmentRequestDto request, CancellationToken cancellationToken = default)
        {
            var patientExists = await _context.Patients.AnyAsync(x => x.Id == patientId && !x.IsDeleted, cancellationToken);
            if (!patientExists)
            {
                throw new NotFoundException("المريض المحدد غير موجود.");
            }

            var attachment = await CreateAttachmentAsync(request, cancellationToken);
            attachment.PatientId = patientId;

            await _context.Attachments.AddAsync(attachment, cancellationToken);
            await _context.SaveChangesAsync(cancellationToken);

            await _auditLogService.RecordAsync(new CreateAuditLogRequestDto
            {
                Action = "AttachmentUploaded",
                EntityName = "PatientAttachment",
                EntityId = attachment.Id,
                Details = $"PatientId={patientId}, FileName={attachment.OriginalFileName}"
            }, cancellationToken);

            return _mapper.Map<AttachmentResponseDto>(attachment);
        }

        public async Task<AttachmentResponseDto> UploadForPatientVisitAsync(Guid patientVisitId, UploadAttachmentRequestDto request, CancellationToken cancellationToken = default)
        {
            var patientVisit = await _context.PatientVisits
                .FirstOrDefaultAsync(x => x.Id == patientVisitId && !x.IsDeleted, cancellationToken);

            if (patientVisit == null)
            {
                throw new NotFoundException("زيارة المريض المحددة غير موجودة.");
            }

            EnsureClinicAccess(patientVisit.ClinicId);

            var attachment = await CreateAttachmentAsync(request, cancellationToken);
            attachment.PatientVisitId = patientVisitId;

            await _context.Attachments.AddAsync(attachment, cancellationToken);
            await _context.SaveChangesAsync(cancellationToken);

            await _auditLogService.RecordAsync(new CreateAuditLogRequestDto
            {
                Action = "AttachmentUploaded",
                EntityName = "PatientVisitAttachment",
                EntityId = attachment.Id,
                ClinicId = patientVisit.ClinicId,
                Details = $"PatientVisitId={patientVisitId}, FileName={attachment.OriginalFileName}"
            }, cancellationToken);

            return _mapper.Map<AttachmentResponseDto>(attachment);
        }

        public async Task<AttachmentDownloadDto> DownloadAsync(Guid attachmentId, CancellationToken cancellationToken = default)
        {
            var attachment = await _context.Attachments
                .Include(x => x.PatientVisit)
                .FirstOrDefaultAsync(x => x.Id == attachmentId && !x.IsDeleted, cancellationToken);

            if (attachment == null)
            {
                throw new NotFoundException("المرفق غير موجود.");
            }

            if (attachment.PatientVisit?.ClinicId != null)
            {
                EnsureClinicAccess(attachment.PatientVisit.ClinicId);
            }

            var stream = await _fileStorageService.OpenReadAsync(attachment.StoragePath, cancellationToken);

            return new AttachmentDownloadDto
            {
                Content = stream,
                ContentType = attachment.ContentType,
                FileName = attachment.OriginalFileName
            };
        }

        public async Task DeleteAsync(Guid attachmentId, CancellationToken cancellationToken = default)
        {
            var attachment = await _context.Attachments
                .Include(x => x.PatientVisit)
                .FirstOrDefaultAsync(x => x.Id == attachmentId && !x.IsDeleted, cancellationToken);

            if (attachment == null)
            {
                throw new NotFoundException("المرفق غير موجود.");
            }

            if (attachment.PatientVisit?.ClinicId != null)
            {
                EnsureClinicAccess(attachment.PatientVisit.ClinicId);
            }

            attachment.IsDeleted = true;
            attachment.IsActive = false;
            attachment.DeletedAt = DateTime.UtcNow;
            attachment.UpdatedAt = DateTime.UtcNow;

            await _context.SaveChangesAsync(cancellationToken);
            await _fileStorageService.DeleteIfExistsAsync(attachment.StoragePath, cancellationToken);

            await _auditLogService.RecordAsync(new CreateAuditLogRequestDto
            {
                Action = "AttachmentDeleted",
                EntityName = "Attachment",
                EntityId = attachment.Id,
                ClinicId = attachment.PatientVisit?.ClinicId,
                Details = $"FileName={attachment.OriginalFileName}"
            }, cancellationToken);
        }

        private async Task<List<AttachmentResponseDto>> GetByParentAsync(Guid? patientId, Guid? patientVisitId, CancellationToken cancellationToken)
        {
            var query = _context.Attachments
                .Include(x => x.PatientVisit)
                .AsQueryable();

            if (patientId.HasValue)
            {
                query = query.Where(x => x.PatientId == patientId.Value);
            }

            if (patientVisitId.HasValue)
            {
                query = query.Where(x => x.PatientVisitId == patientVisitId.Value);
            }

            if (!_currentUser.IsAdmin && _currentUser.ClinicId.HasValue)
            {
                query = query.Where(x => x.PatientVisit == null || x.PatientVisit.ClinicId == _currentUser.ClinicId.Value);
            }

            var attachments = await query
                .OrderByDescending(x => x.CreatedAt)
                .ToListAsync(cancellationToken);

            return _mapper.Map<List<AttachmentResponseDto>>(attachments);
        }

        private async Task<Attachment> CreateAttachmentAsync(UploadAttachmentRequestDto request, CancellationToken cancellationToken)
        {
            var validation = await _uploadValidator.ValidateAsync(request, cancellationToken);
            if (!validation.IsValid)
            {
                throw new AppValidationException(validation.Errors.Select(x => x.ErrorMessage));
            }

            var extension = Path.GetExtension(request.OriginalFileName);
            var storagePath = await _fileStorageService.SaveAsync(request.Content, extension, cancellationToken);

            return new Attachment
            {
                FileName = Path.GetFileName(storagePath),
                OriginalFileName = request.OriginalFileName,
                ContentType = request.ContentType,
                Size = request.Size,
                StoragePath = storagePath,
                UploadedByUserId = _currentUser.UserId
            };
        }

        private void EnsureClinicAccess(Guid? clinicId)
        {
            if (_currentUser.IsAdmin || !_currentUser.ClinicId.HasValue || !clinicId.HasValue)
            {
                return;
            }

            if (_currentUser.ClinicId.Value != clinicId.Value)
            {
                throw new ForbiddenException("ليس لديك صلاحية للوصول إلى هذا المورد خارج نطاق عيادتك.");
            }
        }
    }
}
