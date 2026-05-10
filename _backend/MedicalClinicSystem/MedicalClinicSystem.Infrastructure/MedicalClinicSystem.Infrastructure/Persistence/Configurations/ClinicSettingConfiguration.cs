using MedicalClinicSystem.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace MedicalClinicSystem.Infrastructure.Persistence.Configurations
{
    public class ClinicSettingConfiguration : IEntityTypeConfiguration<ClinicSetting>
    {
        public void Configure(EntityTypeBuilder<ClinicSetting> builder)
        {
            builder.ToTable("ClinicSettings");

            builder.HasKey(x => x.Id);
            builder.Property(x => x.BusinessDisplayName).IsRequired().HasMaxLength(200);
            builder.Property(x => x.LogoPath).HasMaxLength(500);
            builder.Property(x => x.DefaultWorkDays).IsRequired().HasMaxLength(100);
            builder.Property(x => x.CancellationPolicyText).HasMaxLength(2000);
            builder.Property(x => x.ReportFooterText).HasMaxLength(1000);

            builder.HasIndex(x => x.ClinicId).IsUnique().HasFilter("\"ClinicId\" IS NOT NULL");

            builder.HasOne(x => x.Clinic)
                .WithMany()
                .HasForeignKey(x => x.ClinicId)
                .OnDelete(DeleteBehavior.Cascade);
        }
    }
}
