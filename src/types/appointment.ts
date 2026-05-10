export type AppointmentStatusValue = number | string;

export type AppointmentResponseDto = {
  id: string;
  doctorId: string;
  doctorName: string;
  patientId: string;
  patientName: string;
  clinicId: string;
  clinicName: string;
  appointmentDate: string;
  startTime: string;
  status: AppointmentStatusValue;
  notes: string;
  cancellationReason: string;
  patientVisitId: string | null;
  isLockedByVisit: boolean;
};

export type AppointmentUpsertDto = {
  doctorId: string;
  patientId: string;
  clinicId: string;
  appointmentDate: string;
  startTime: string;
  status: AppointmentStatusValue;
  notes?: string | null;
};

export type AppointmentCancelDto = {
  cancellationReason: string;
};

export type AppointmentUpdateStatusDto = {
  status: AppointmentStatusValue;
};

export type AppointmentFilterRequest = {
  doctorId?: string;
  patientId?: string;
  clinicId?: string;
  status?: string;
  appointmentDate?: string;
  search?: string;
  pageNumber: number;
  pageSize: number;
};

export type AppointmentsQueryResult = {
  items: AppointmentResponseDto[];
  totalCount: number;
  pageNumber: number;
  pageSize: number;
};

export type AppointmentFormState = {
  doctorId: string;
  patientId: string;
  clinicId: string;
  appointmentDate: string;
  startTime: string;
  status: string;
  notes: string;
};

export type AppointmentFormErrors = Partial<Record<keyof AppointmentFormState, string>> & {
  cancellationReason?: string;
};

export type AppointmentStatusOption = {
  value: number;
  key: string;
  label: string;
  badgeClass: "badgeOk" | "badgeWarn" | "badgeNeutral" | "badgeDanger";
  allowManualSelection: boolean;
};

export const appointmentStatusOptions: AppointmentStatusOption[] = [
  { value: 1, key: "scheduled", label: "مجدول", badgeClass: "badgeNeutral", allowManualSelection: true },
  { value: 2, key: "confirmed", label: "مؤكد", badgeClass: "badgeOk", allowManualSelection: true },
  { value: 3, key: "completed", label: "مكتمل", badgeClass: "badgeOk", allowManualSelection: false },
  { value: 4, key: "cancelled", label: "ملغي", badgeClass: "badgeDanger", allowManualSelection: true },
  { value: 5, key: "no_show", label: "لم يحضر", badgeClass: "badgeWarn", allowManualSelection: true },
];

export const appointmentValidationLimits = {
  notes: 2000,
  cancellationReason: 500,
} as const;

export function normalizeDateOnly(value: string | null | undefined): string {
  if (!value) return "";
  const trimmed = String(value).trim();
  const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return "";
  return `${match[1]}-${match[2]}-${match[3]}`;
}

export function normalizeTimeOnly(value: string | null | undefined): string {
  if (!value) return "";
  const trimmed = String(value).trim();
  const match = trimmed.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!match) return "";
  const hh = match[1].padStart(2, "0");
  return `${hh}:${match[2]}`;
}

export function toTimeSpan(value: string): string {
  const normalized = normalizeTimeOnly(value);
  return normalized ? `${normalized}:00` : "";
}

export function formatTimeDisplay(value: string): string {
  const normalized = normalizeTimeOnly(value);
  return normalized || "—";
}

export function parseTimeToMinutes(value: string): number | null {
  const normalized = normalizeTimeOnly(value);
  if (!normalized) return null;
  const [hourText, minuteText] = normalized.split(":");
  const hours = Number(hourText);
  const minutes = Number(minuteText);
  if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return null;
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return hours * 60 + minutes;
}

export function isTimeRangeValid(startTime: string, endTime: string): boolean {
  const startMinutes = parseTimeToMinutes(startTime);
  const endMinutes = parseTimeToMinutes(endTime);
  if (startMinutes === null || endMinutes === null) return false;
  return endMinutes > startMinutes;
}

export function formatDuration(startTime: string, endTime: string): string {
  const startMinutes = parseTimeToMinutes(startTime);
  const endMinutes = parseTimeToMinutes(endTime);
  if (startMinutes === null || endMinutes === null || endMinutes <= startMinutes) return "—";
  const total = endMinutes - startMinutes;
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  if (hours > 0 && minutes > 0) return `${hours} س ${minutes} د`;
  if (hours > 0) return `${hours} س`;
  return `${minutes} د`;
}

export function getStatusMeta(status: AppointmentStatusValue): AppointmentStatusOption {
  if (typeof status === "number") {
    return appointmentStatusOptions.find((item) => item.value === status) ?? appointmentStatusOptions[0];
  }

  const normalized = String(status).trim().toLowerCase();
  const fromKey = appointmentStatusOptions.find((item) => item.key === normalized);
  if (fromKey) return fromKey;

  if (normalized.includes("confirm")) return appointmentStatusOptions[1];
  if (normalized.includes("complete")) return appointmentStatusOptions[2];
  if (normalized.includes("cancel")) return appointmentStatusOptions[3];
  if (normalized.includes("show")) return appointmentStatusOptions[4];
  return appointmentStatusOptions[0];
}

export function getStatusLabel(status: AppointmentStatusValue): string {
  if (typeof status === "string" && status.trim() && !Number.isFinite(Number(status))) {
    const mapped = getStatusMeta(status);
    if (mapped.key === "scheduled" && status.trim().toLowerCase() !== "scheduled") return status;
    return mapped.label;
  }
  return getStatusMeta(status).label;
}

export function getStatusBadgeClass(status: AppointmentStatusValue): string {
  return getStatusMeta(status).badgeClass;
}

export function isCompletedStatus(status: AppointmentStatusValue): boolean {
  const meta = getStatusMeta(status);
  return meta.key === "completed";
}

export function createDefaultAppointmentForm(): AppointmentFormState {
  return {
    doctorId: "",
    patientId: "",
    clinicId: "",
    appointmentDate: "",
    startTime: "",
    status: String(appointmentStatusOptions[0].value),
    notes: "",
  };
}
