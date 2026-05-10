namespace MedicalClinicSystem.Domain.Entities
{
    public class Attachment : BaseEntity
    {
        public string FileName { get; set; } = string.Empty;
        public string OriginalFileName { get; set; } = string.Empty;
        public string ContentType { get; set; } = "application/octet-stream";
        public long Size { get; set; }
        public string StoragePath { get; set; } = string.Empty;

        public Guid? UploadedByUserId { get; set; }

        public Guid? PatientId { get; set; }
        public Guid? PatientVisitId { get; set; }

        public Patient? Patient { get; set; }
        public PatientVisit? PatientVisit { get; set; }
    }
}
