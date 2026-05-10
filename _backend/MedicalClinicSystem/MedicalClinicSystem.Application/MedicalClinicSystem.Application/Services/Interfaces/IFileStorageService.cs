namespace MedicalClinicSystem.Application.Services.Interfaces
{
    public interface IFileStorageService
    {
        Task<string> SaveAsync(Stream stream, string extension, CancellationToken cancellationToken = default);
        Task<Stream> OpenReadAsync(string storagePath, CancellationToken cancellationToken = default);
        Task DeleteIfExistsAsync(string storagePath, CancellationToken cancellationToken = default);
    }
}
