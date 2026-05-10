using MedicalClinicSystem.API.Authorization;
using MedicalClinicSystem.Application.DTOs.Attachment;
using MedicalClinicSystem.Application.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace MedicalClinicSystem.API.Controllers.Attachments
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize(Roles = AppRoles.AllStaff)]
    public class AttachmentsController : ControllerBase
    {
        private readonly IAttachmentService _attachmentService;

        public AttachmentsController(IAttachmentService attachmentService)
        {
            _attachmentService = attachmentService;
        }

        [HttpPost("patients/{patientId:guid}")]
        public async Task<ActionResult<AttachmentResponseDto>> UploadForPatient(Guid patientId, IFormFile file, CancellationToken cancellationToken)
        {
            if (file == null || file.Length == 0)
            {
                return BadRequest("لم يتم إرسال ملف صالح.");
            }

            await using var stream = file.OpenReadStream();
            var result = await _attachmentService.UploadForPatientAsync(patientId, new UploadAttachmentRequestDto
            {
                OriginalFileName = file.FileName,
                ContentType = file.ContentType,
                Size = file.Length,
                Content = stream
            }, cancellationToken);

            return Ok(result);
        }

        [HttpPost("patient-visits/{patientVisitId:guid}")]
        public async Task<ActionResult<AttachmentResponseDto>> UploadForPatientVisit(Guid patientVisitId, IFormFile file, CancellationToken cancellationToken)
        {
            if (file == null || file.Length == 0)
            {
                return BadRequest("لم يتم إرسال ملف صالح.");
            }

            await using var stream = file.OpenReadStream();
            var result = await _attachmentService.UploadForPatientVisitAsync(patientVisitId, new UploadAttachmentRequestDto
            {
                OriginalFileName = file.FileName,
                ContentType = file.ContentType,
                Size = file.Length,
                Content = stream
            }, cancellationToken);

            return Ok(result);
        }

        [HttpGet("patients/{patientId:guid}")]
        public async Task<ActionResult<List<AttachmentResponseDto>>> GetByPatientId(Guid patientId, CancellationToken cancellationToken)
        {
            var result = await _attachmentService.GetByPatientIdAsync(patientId, cancellationToken);
            return Ok(result);
        }

        [HttpGet("patient-visits/{patientVisitId:guid}")]
        public async Task<ActionResult<List<AttachmentResponseDto>>> GetByPatientVisitId(Guid patientVisitId, CancellationToken cancellationToken)
        {
            var result = await _attachmentService.GetByPatientVisitIdAsync(patientVisitId, cancellationToken);
            return Ok(result);
        }

        [HttpGet("{attachmentId:guid}/download")]
        public async Task<IActionResult> Download(Guid attachmentId, CancellationToken cancellationToken)
        {
            var result = await _attachmentService.DownloadAsync(attachmentId, cancellationToken);
            return File(result.Content, result.ContentType, result.FileName);
        }

        [Authorize(Roles = AppRoles.AdminOrReceptionist)]
        [HttpDelete("{attachmentId:guid}")]
        public async Task<IActionResult> Delete(Guid attachmentId, CancellationToken cancellationToken)
        {
            await _attachmentService.DeleteAsync(attachmentId, cancellationToken);
            return NoContent();
        }
    }
}
