export type PatientVisitResponseDto = {
  id: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  clinicId: string;
  clinicName: string;
  appointmentId: string | null;
  visitDate: string;
  chiefComplaint: string;
  diagnosis: string;
  treatmentPlan: string;
  prescription: string;
  notes: string;
  followUpDate: string;
};

export type PatientVisitUpsertDto = {
  patientId: string;
  doctorId: string;
  clinicId: string;
  appointmentId?: string | null;
  visitDate: string;
  chiefComplaint: string;
  diagnosis?: string | null;
  treatmentPlan?: string | null;
  prescription?: string | null;
  notes?: string | null;
  followUpDate?: string | null;
};

export type PatientVisitFilterRequest = {
  patientId?: string;
  doctorId?: string;
  clinicId?: string;
  appointmentId?: string;
  fromDate?: string;
  toDate?: string;
  chiefComplaint?: string;
  diagnosis?: string;
  pageNumber: number;
  pageSize: number;
};

export type PatientVisitsQueryResult = {
  items: PatientVisitResponseDto[];
  totalCount: number;
  pageNumber: number;
  pageSize: number;
};

export type PatientVisitFormState = {
  patientId: string;
  doctorId: string;
  clinicId: string;
  appointmentId: string;
  visitDate: string;
  chiefComplaint: string;
  diagnosis: string;
  treatmentPlan: string;
  prescription: string;
  notes: string;
  followUpDate: string;
};

export type PatientVisitFormErrors = Partial<Record<keyof PatientVisitFormState, string>>;

export const patientVisitValidationLimits = {
  chiefComplaint: 1000,
  diagnosis: 2000,
  treatmentPlan: 2000,
  prescription: 2000,
  notes: 3000,
} as const;

export function normalizeDateOnly(value: string | null | undefined): string {
  if (!value) return "";
  const trimmed = String(value).trim();
  const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return "";
  return `${match[1]}-${match[2]}-${match[3]}`;
}

export function toBackendDateStart(dateOnly: string): string {
  const normalized = normalizeDateOnly(dateOnly);
  return normalized ? `${normalized}T00:00:00` : "";
}

export function toBackendDateEnd(dateOnly: string): string {
  const normalized = normalizeDateOnly(dateOnly);
  return normalized ? `${normalized}T23:59:59` : "";
}

export function isFollowUpDateValid(visitDate: string, followUpDate: string): boolean {
  const visit = normalizeDateOnly(visitDate);
  const followUp = normalizeDateOnly(followUpDate);
  if (!followUp) return true;
  if (!visit) return false;
  return followUp >= visit;
}

export function getLatestVisit(visits: PatientVisitResponseDto[]): PatientVisitResponseDto | null {
  if (visits.length === 0) return null;
  return [...visits].sort((first, second) => (first.visitDate < second.visitDate ? 1 : -1))[0];
}

export function getNearestFollowUpDate(visits: PatientVisitResponseDto[], fromDate: string): string {
  const normalizedFrom = normalizeDateOnly(fromDate);
  const values = visits
    .map((visit) => normalizeDateOnly(visit.followUpDate))
    .filter((date) => Boolean(date) && (!normalizedFrom || date >= normalizedFrom))
    .sort((first, second) => (first > second ? 1 : -1));
  return values[0] ?? "";
}

export function emptyPatientVisitForm(): PatientVisitFormState {
  return {
    patientId: "",
    doctorId: "",
    clinicId: "",
    appointmentId: "",
    visitDate: "",
    chiefComplaint: "",
    diagnosis: "",
    treatmentPlan: "",
    prescription: "",
    notes: "",
    followUpDate: "",
  };
}
