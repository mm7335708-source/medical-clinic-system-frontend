export type DoctorScheduleResponseDto = {
  id: string;
  doctorId: string;
  doctorName: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
};

export type DoctorScheduleUpsertDto = {
  doctorId: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
};

export type DoctorScheduleFormState = {
  doctorId: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
};

export type DoctorScheduleFormErrors = Partial<Record<keyof DoctorScheduleFormState, string>>;

export type DayOfWeekOption = {
  value: number;
  label: string;
};

export const dayOfWeekOptions: DayOfWeekOption[] = [
  { value: 0, label: "الأحد" },
  { value: 1, label: "الاثنين" },
  { value: 2, label: "الثلاثاء" },
  { value: 3, label: "الأربعاء" },
  { value: 4, label: "الخميس" },
  { value: 5, label: "الجمعة" },
  { value: 6, label: "السبت" },
];

export function getArabicDayName(dayOfWeek: number): string {
  return dayOfWeekOptions.find((item) => item.value === dayOfWeek)?.label ?? "غير معروف";
}

function parseTimeToMinutes(value: string): number | null {
  const trimmed = value.trim();
  const match = trimmed.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!match) return null;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return null;
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return hours * 60 + minutes;
}

export function toInputTime(value: string): string {
  const trimmed = value.trim();
  const match = trimmed.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return "";
  const hours = match[1].padStart(2, "0");
  return `${hours}:${match[2]}`;
}

export function toTimeSpan(value: string): string {
  const normalized = toInputTime(value);
  if (!normalized) return "";
  return `${normalized}:00`;
}

export function isValidScheduleTimeRange(startTime: string, endTime: string): boolean {
  const startMinutes = parseTimeToMinutes(startTime);
  const endMinutes = parseTimeToMinutes(endTime);
  if (startMinutes === null || endMinutes === null) return false;
  return endMinutes > startMinutes;
}

export function formatScheduleDuration(startTime: string, endTime: string): string {
  const startMinutes = parseTimeToMinutes(startTime);
  const endMinutes = parseTimeToMinutes(endTime);
  if (startMinutes === null || endMinutes === null || endMinutes <= startMinutes) return "—";

  const totalMinutes = endMinutes - startMinutes;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours > 0 && minutes > 0) return `${hours} س ${minutes} د`;
  if (hours > 0) return `${hours} س`;
  return `${minutes} د`;
}

