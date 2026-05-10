using MedicalClinicSystem.Application.DTOs.Attachment;

namespace MedicalClinicSystem.Application.Services.Interfaces
{
    public interface IAttachmentService
    {
        Task<AttachmentResponseDto> UploadForPatientAsync(Guid patientId, UploadAttachmentRequestDto request, CancellationToken cancellationToken = default);
        Task<AttachmentResponseDto> UploadForPatientVisitAsync(Guid patientVisitId, UploadAttachmentRequestDto request, CancellationToken cancellationToken = default);
        Task<List<AttachmentResponseDto>> GetByPatientIdAsync(Guid patientId, CancellationToken cancellationToken = default);
        Task<List<AttachmentResponseDto>> GetByPatientVisitIdAsync(Guid patientVisitId, CancellationToken cancellationToken = default);
        Task<AttachmentDownloadDto> DownloadAsync(Guid attachmentId, CancellationToken cancellationToken = default);
        Task DeleteAsync(Guid attachmentId, CancellationToken cancellationToken = default);
    }
}
