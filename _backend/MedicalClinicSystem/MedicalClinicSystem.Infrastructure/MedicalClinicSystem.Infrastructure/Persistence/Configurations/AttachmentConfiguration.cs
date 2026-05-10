using MedicalClinicSystem.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace MedicalClinicSystem.Infrastructure.Persistence.Configurations
{
    public class AttachmentConfiguration : IEntityTypeConfiguration<Attachment>
    {
        public void Configure(EntityTypeBuilder<Attachment> builder)
        {
            builder.ToTable("Attachments");

            builder.HasKey(x => x.Id);

            builder.Property(x => x.FileName).IsRequired().HasMaxLength(260);
            builder.Property(x => x.OriginalFileName).IsRequired().HasMaxLength(260);
            builder.Property(x => x.ContentType).IsRequired().HasMaxLength(200);
            builder.Property(x => x.StoragePath).IsRequired().HasMaxLength(500);
            builder.Property(x => x.Size).IsRequired();

            builder.HasIndex(x => x.PatientId);
            builder.HasIndex(x => x.PatientVisitId);

            builder.HasOne(x => x.Patient)
                .WithMany(x => x.Attachments)
                .HasForeignKey(x => x.PatientId)
                .OnDelete(DeleteBehavior.Cascade);

            builder.HasOne(x => x.PatientVisit)
                .WithMany(x => x.Attachments)
                .HasForeignKey(x => x.PatientVisitId)
                .OnDelete(DeleteBehavior.Cascade);
        }
    }
}
