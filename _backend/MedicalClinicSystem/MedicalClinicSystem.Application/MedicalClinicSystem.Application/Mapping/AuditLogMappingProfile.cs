using AutoMapper;
using MedicalClinicSystem.Application.DTOs.Audit;
using MedicalClinicSystem.Domain.Entities;

namespace MedicalClinicSystem.Application.Mapping
{
    public class AuditLogMappingProfile : Profile
    {
        public AuditLogMappingProfile()
        {
            CreateMap<AuditLog, AuditLogResponseDto>();
        }
    }
}
