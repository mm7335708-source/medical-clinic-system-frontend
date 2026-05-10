namespace MedicalClinicSystem.Application.DTOs.Attachment
{
    public class UploadAttachmentRequestDto
    {
        public required string OriginalFileName { get; set; }
        public required string ContentType { get; set; }
        public required long Size { get; set; }
        public required Stream Content { get; set; }
    }
}
