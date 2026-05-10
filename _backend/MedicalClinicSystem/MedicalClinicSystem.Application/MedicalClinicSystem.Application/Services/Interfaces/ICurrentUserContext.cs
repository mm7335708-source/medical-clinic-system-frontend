namespace MedicalClinicSystem.Application.Services.Interfaces
{
    public interface ICurrentUserContext
    {
        bool IsAuthenticated { get; }
        Guid? UserId { get; }
        Guid? DoctorId { get; }
        Guid? ClinicId { get; }
        string? RoleName { get; }
        bool IsInRole(string roleName);
        bool IsAdmin { get; }
    }
}
