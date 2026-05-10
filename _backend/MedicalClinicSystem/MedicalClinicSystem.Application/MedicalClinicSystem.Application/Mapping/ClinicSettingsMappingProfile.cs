using AutoMapper;
using MedicalClinicSystem.Application.DTOs.Settings;
using MedicalClinicSystem.Domain.Entities;

namespace MedicalClinicSystem.Application.Mapping
{
    public class ClinicSettingsMappingProfile : Profile
    {
        public ClinicSettingsMappingProfile()
        {
            CreateMap<ClinicSetting, ClinicSettingsResponseDto>()
                .ForMember(dest => dest.UpdatedAt, opt => opt.MapFrom(src => src.UpdatedAt ?? src.CreatedAt));
        }
    }
}
