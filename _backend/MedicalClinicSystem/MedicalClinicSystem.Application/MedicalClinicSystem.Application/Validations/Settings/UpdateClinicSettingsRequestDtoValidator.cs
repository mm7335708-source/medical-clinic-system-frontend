using FluentValidation;
using MedicalClinicSystem.Application.DTOs.Settings;

namespace MedicalClinicSystem.Application.Validations.Settings
{
    public class UpdateClinicSettingsRequestDtoValidator : AbstractValidator<UpdateClinicSettingsRequestDto>
    {
        public UpdateClinicSettingsRequestDtoValidator()
        {
            RuleFor(x => x.BusinessDisplayName)
                .NotEmpty()
                .MaximumLength(200);

            RuleFor(x => x.LogoPath)
                .MaximumLength(500)
                .When(x => !string.IsNullOrWhiteSpace(x.LogoPath));

            RuleFor(x => x.AppointmentSlotDurationMinutes)
                .InclusiveBetween(5, 180);

            RuleFor(x => x.DefaultWorkDays)
                .NotEmpty()
                .MaximumLength(100);

            RuleFor(x => x.CancellationPolicyText)
                .MaximumLength(2000)
                .When(x => !string.IsNullOrWhiteSpace(x.CancellationPolicyText));

            RuleFor(x => x.ReportFooterText)
                .MaximumLength(1000)
                .When(x => !string.IsNullOrWhiteSpace(x.ReportFooterText));
        }
    }
}
