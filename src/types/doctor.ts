export type DoctorResponseDto = {
  id: string;
  fullName: string;
  phoneNumber: string;
  experienceYears: number;
  clinicId: string;
  clinicName: string;
  specialtyId: string;
  specialtyName: string;
};

export type DoctorUpsertDto = {
  fullName: string;
  phoneNumber: string;
  experienceYears: number;
  clinicId: string;
  specialtyId: string;
};

export type DoctorFormState = DoctorUpsertDto;
export type DoctorFormErrors = Partial<Record<keyof DoctorFormState, string>>;

export type DoctorFilterRequest = {
  clinicId?: string;
  specialtyId?: string;
  name?: string;
  pageNumber: number;
  pageSize: number;
};

export type DoctorsQueryResult = {
  items: DoctorResponseDto[];
  totalCount: number;
  pageNumber: number;
  pageSize: number;
};

export const doctorValidationLimits = {
  fullName: 150,
  phoneNumber: 20,
} as const;
