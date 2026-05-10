using AutoMapper;
using MedicalClinicSystem.Application.DTOs.Attachment;
using MedicalClinicSystem.Domain.Entities;

namespace MedicalClinicSystem.Application.Mapping
{
    public class AttachmentMappingProfile : Profile
    {
        public AttachmentMappingProfile()
        {
            CreateMap<Attachment, AttachmentResponseDto>();
        }
    }
}
