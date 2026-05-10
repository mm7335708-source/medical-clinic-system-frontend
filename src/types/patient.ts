export type PatientGender = 1 | 2;

export type PatientResponseDto = {
  id: string;
  fullName: string;
  phoneNumber: string;
  gender: number;
  dateOfBirth: string;
  address: string;
};

export type PatientUpsertDto = {
  fullName: string;
  phoneNumber: string;
  gender: number;
  dateOfBirth: string;
  address?: string;
};

export type PatientFormState = {
  fullName: string;
  phoneNumber: string;
  gender: string;
  dateOfBirth: string;
  address: string;
};

export type PatientFormErrors = Partial<Record<keyof PatientFormState, string>>;

export type PatientFilterRequest = {
  name?: string;
  phone?: string;
  pageNumber: number;
  pageSize: number;
};

export type PatientsQueryResult = {
  items: PatientResponseDto[];
  totalCount: number;
  pageNumber: number;
  pageSize: number;
};

export type GenderOption = {
  value: PatientGender;
  label: string;
};

export const genderOptions: GenderOption[] = [
  { value: 1, label: "ذكر" },
  { value: 2, label: "أنثى" },
];

export const patientValidationLimits = {
  fullName: 150,
  phoneNumber: 20,
  address: 250,
} as const;

export function getGenderLabel(value: number): string {
  return genderOptions.find((item) => item.value === value)?.label ?? "غير محدد";
}

export function normalizeDateOnly(value: string): string {
  const trimmed = value.trim();
  const isoLike = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!isoLike) return "";
  return `${isoLike[1]}-${isoLike[2]}-${isoLike[3]}`;
}

export function toBackendDateTime(dateOnly: string): string {
  const normalized = normalizeDateOnly(dateOnly);
  return normalized ? `${normalized}T00:00:00` : "";
}

export function calculateAge(dateOnly: string): number | null {
  const normalized = normalizeDateOnly(dateOnly);
  if (!normalized) return null;

  const [yearText, monthText, dayText] = normalized.split("-");
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null;

  const today = new Date();
  let age = today.getFullYear() - year;
  const hasHadBirthday =
    today.getMonth() + 1 > month || (today.getMonth() + 1 === month && today.getDate() >= day);
  if (!hasHadBirthday) age -= 1;
  return age >= 0 ? age : null;
}
