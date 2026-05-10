import type { DoctorResponseDto } from "../types/doctor";
import type { RoleResponseDto, UserResponseDto } from "../types/user";

export const previewRoles: RoleResponseDto[] = [
  { Id: "role-admin", Name: "Admin", Description: "Clinic administrator account" },
  { Id: "role-reception", Name: "Receptionist", Description: "Front desk and appointment operations" },
  { Id: "role-doctor", Name: "Doctor", Description: "Doctor account linked to DoctorId" },
];

export const previewDoctors: DoctorResponseDto[] = [
  {
    id: "doc-001",
    fullName: "Dr. Sara Al-Khateeb",
    phoneNumber: "0770-111-2233",
    experienceYears: 9,
    clinicId: "clinic-01",
    clinicName: "Main Clinic",
    specialtyId: "spec-01",
    specialtyName: "Cardiology",
  },
  {
    id: "doc-002",
    fullName: "Dr. Omar Hasan",
    phoneNumber: "0770-444-9988",
    experienceYears: 6,
    clinicId: "clinic-01",
    clinicName: "Main Clinic",
    specialtyId: "spec-02",
    specialtyName: "Internal Medicine",
  },
];

export const previewUsers: UserResponseDto[] = [
  {
    Id: "usr-001",
    FullName: "Ahmed Al-Najjar",
    UserName: "ahmed.admin",
    Email: "ahmed.admin@clinic.local",
    PhoneNumber: "0770-123-4567",
    RoleId: "role-admin",
    DoctorId: null,
    IsActive: true,
    IsDeleted: false,
    RoleName: "Admin",
  },
  {
    Id: "usr-002",
    FullName: "Rana Ali",
    UserName: "rana.reception",
    Email: "rana.reception@clinic.local",
    PhoneNumber: "0770-234-5678",
    RoleId: "role-reception",
    DoctorId: null,
    IsActive: true,
    IsDeleted: false,
    RoleName: "Receptionist",
  },
  {
    Id: "usr-003",
    FullName: "Dr. Sara Al-Khateeb",
    UserName: "sara.doctor",
    Email: "sara.doctor@clinic.local",
    PhoneNumber: "0770-111-2233",
    RoleId: "role-doctor",
    DoctorId: "doc-001",
    IsActive: true,
    IsDeleted: false,
    RoleName: "Doctor",
  },
  {
    Id: "usr-004",
    FullName: "Dr. Omar Hasan",
    UserName: "omar.doctor",
    Email: "omar.doctor@clinic.local",
    PhoneNumber: "0770-444-9988",
    RoleId: "role-doctor",
    DoctorId: "doc-002",
    IsActive: false,
    IsDeleted: false,
    RoleName: "Doctor",
  },
];

export const previewCurrentUser: UserResponseDto = previewUsers[0];
