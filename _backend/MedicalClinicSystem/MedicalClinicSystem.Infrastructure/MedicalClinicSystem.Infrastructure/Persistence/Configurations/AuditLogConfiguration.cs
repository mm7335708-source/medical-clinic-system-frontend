using MedicalClinicSystem.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace MedicalClinicSystem.Infrastructure.Persistence.Configurations
{
    public class AuditLogConfiguration : IEntityTypeConfiguration<AuditLog>
    {
        public void Configure(EntityTypeBuilder<AuditLog> builder)
        {
            builder.ToTable("AuditLogs");

            builder.HasKey(x => x.Id);

            builder.Property(x => x.Action).IsRequired().HasMaxLength(100);
            builder.Property(x => x.EntityName).IsRequired().HasMaxLength(100);
            builder.Property(x => x.Details).HasMaxLength(3000);

            builder.HasIndex(x => x.CreatedAt);
            builder.HasIndex(x => x.ClinicId);
            builder.HasIndex(x => x.UserId);
            builder.HasIndex(x => x.EntityName);
        }
    }
}
