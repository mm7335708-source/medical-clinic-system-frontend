using MedicalClinicSystem.Application.DTOs.Settings;

namespace MedicalClinicSystem.Application.Services.Interfaces
{
    public interface IClinicSettingsService
    {
        Task<ClinicSettingsResponseDto> GetCurrentAsync(CancellationToken cancellationToken = default);
        Task<ClinicSettingsResponseDto> GetByClinicIdAsync(Guid clinicId, CancellationToken cancellationToken = default);
        Task<ClinicSettingsResponseDto> UpsertCurrentAsync(UpdateClinicSettingsRequestDto request, CancellationToken cancellationToken = default);
    }
}
