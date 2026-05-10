using FluentValidation;
using MedicalClinicSystem.Application.DTOs.Attachment;

namespace MedicalClinicSystem.Application.Validations.Attachment
{
    public class UploadAttachmentRequestDtoValidator : AbstractValidator<UploadAttachmentRequestDto>
    {
        private const long MaxFileSize = 20 * 1024 * 1024;

        public UploadAttachmentRequestDtoValidator()
        {
            RuleFor(x => x.OriginalFileName)
                .NotEmpty()
                .MaximumLength(260);

            RuleFor(x => x.ContentType)
                .NotEmpty()
                .MaximumLength(200);

            RuleFor(x => x.Size)
                .GreaterThan(0)
                .LessThanOrEqualTo(MaxFileSize);

            RuleFor(x => x.Content)
                .NotNull();
        }
    }
}
