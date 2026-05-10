using MedicalClinicSystem.Application.Services.Interfaces;
using Microsoft.Extensions.Configuration;

namespace MedicalClinicSystem.Infrastructure.Services
{
    public class LocalFileStorageService : IFileStorageService
    {
        private readonly string _rootPath;

        public LocalFileStorageService(IConfiguration configuration)
        {
            var configured = configuration["AttachmentStorage:RootPath"];
            _rootPath = Path.GetFullPath(string.IsNullOrWhiteSpace(configured)
                ? Path.Combine(AppContext.BaseDirectory, "uploads", "attachments")
                : configured);
        }

        public async Task<string> SaveAsync(Stream stream, string extension, CancellationToken cancellationToken = default)
        {
            Directory.CreateDirectory(_rootPath);

            var safeExtension = string.IsNullOrWhiteSpace(extension) ? ".bin" : extension;
            var fileName = $"{Guid.NewGuid():N}{safeExtension}";
            var fullPath = Path.Combine(_rootPath, fileName);

            await using var fileStream = File.Create(fullPath);
            await stream.CopyToAsync(fileStream, cancellationToken);

            return fileName;
        }

        public Task<Stream> OpenReadAsync(string storagePath, CancellationToken cancellationToken = default)
        {
            var fullPath = Path.Combine(_rootPath, storagePath);
            if (!File.Exists(fullPath))
            {
                throw new FileNotFoundException("Attachment file not found on disk.", storagePath);
            }

            Stream stream = File.OpenRead(fullPath);
            return Task.FromResult(stream);
        }

        public Task DeleteIfExistsAsync(string storagePath, CancellationToken cancellationToken = default)
        {
            var fullPath = Path.Combine(_rootPath, storagePath);
            if (File.Exists(fullPath))
            {
                File.Delete(fullPath);
            }

            return Task.CompletedTask;
        }
    }
}
