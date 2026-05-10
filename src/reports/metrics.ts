import type { AppointmentResponseDto } from "../types/appointment";
import { calculateAge, getGenderLabel } from "../types/patient";
import type { PatientResponseDto } from "../types/patient";
import type { PatientVisitResponseDto } from "../types/patientVisit";
import { daysAgoDateOnly, normalizeDateOnly, resolveAppointmentStatusKey, withinDateRange } from "./useReportsDataset";

export type CountItem = {
  id: string;
  label: string;
  count: number;
  subtitle?: string;
};

export function filterAppointments(
  items: AppointmentResponseDto[],
  filters: {
    fromDate: string;
    toDate: string;
    clinicId?: string;
    doctorId?: string;
    status?: string;
  },
): AppointmentResponseDto[] {
  return items.filter((item) => {
    if (filters.clinicId && item.clinicId !== filters.clinicId) return false;
    if (filters.doctorId && item.doctorId !== filters.doctorId) return false;
    if (filters.status && resolveAppointmentStatusKey(item.status) !== filters.status) return false;
    return withinDateRange(item.appointmentDate, filters.fromDate, filters.toDate);
  });
}

export function filterVisits(
  items: PatientVisitResponseDto[],
  filters: {
    fromDate: string;
    toDate: string;
    clinicId?: string;
    doctorId?: string;
  },
): PatientVisitResponseDto[] {
  return items.filter((item) => {
    if (filters.clinicId && item.clinicId !== filters.clinicId) return false;
    if (filters.doctorId && item.doctorId !== filters.doctorId) return false;
    return withinDateRange(item.visitDate, filters.fromDate, filters.toDate);
  });
}

export function groupAppointmentsByStatus(items: AppointmentResponseDto[]): CountItem[] {
  const map = new Map<string, number>();
  const labels: Record<string, string> = {
    scheduled: "مجدول",
    confirmed: "مؤكد",
    completed: "مكتمل",
    cancelled: "ملغي",
    no_show: "لم يحضر",
  };

  items.forEach((item) => {
    const key = resolveAppointmentStatusKey(item.status);
    map.set(key, (map.get(key) ?? 0) + 1);
  });

  return ["scheduled", "confirmed", "completed", "cancelled", "no_show"].map((key) => ({
    id: key,
    label: labels[key],
    count: map.get(key) ?? 0,
  }));
}

export function groupByDoctor<T extends { doctorId: string; doctorName: string }>(items: T[]): CountItem[] {
  const map = new Map<string, CountItem>();
  items.forEach((item) => {
    const existing = map.get(item.doctorId);
    if (!existing) {
      map.set(item.doctorId, { id: item.doctorId, label: item.doctorName || "غير معروف", count: 1 });
      return;
    }
    existing.count += 1;
  });
  return [...map.values()].sort((a, b) => (b.count === a.count ? a.label.localeCompare(b.label, "ar") : b.count - a.count));
}

export function groupByClinic<T extends { clinicId: string; clinicName: string }>(items: T[]): CountItem[] {
  const map = new Map<string, CountItem>();
  items.forEach((item) => {
    const existing = map.get(item.clinicId);
    if (!existing) {
      map.set(item.clinicId, { id: item.clinicId, label: item.clinicName || "غير معروف", count: 1 });
      return;
    }
    existing.count += 1;
  });
  return [...map.values()].sort((a, b) => (b.count === a.count ? a.label.localeCompare(b.label, "ar") : b.count - a.count));
}

export function buildLastDaysSeries<T>(
  items: T[],
  dayCount: number,
  getDateValue: (item: T) => string,
): Array<{ date: string; count: number }> {
  const fromDate = daysAgoDateOnly(dayCount - 1);
  const counts = new Map<string, number>();

  items.forEach((item) => {
    const date = normalizeDateOnly(getDateValue(item));
    if (!date || date < fromDate) return;
    counts.set(date, (counts.get(date) ?? 0) + 1);
  });

  const result: Array<{ date: string; count: number }> = [];
  for (let day = dayCount - 1; day >= 0; day -= 1) {
    const date = daysAgoDateOnly(day);
    result.push({ date, count: counts.get(date) ?? 0 });
  }
  return result;
}

export function summarizeAppointmentsVsVisits(appointments: AppointmentResponseDto[], visits: PatientVisitResponseDto[]) {
  const appointmentsCount = appointments.length;
  const visitsCount = visits.length;
  const conversionRate = appointmentsCount > 0 ? Math.round((visitsCount / appointmentsCount) * 100) : 0;
  const completedAppointments = appointments.filter((item) => resolveAppointmentStatusKey(item.status) === "completed").length;
  const completionRate = appointmentsCount > 0 ? Math.round((completedAppointments / appointmentsCount) * 100) : 0;
  const cancelledCount = appointments.filter((item) => resolveAppointmentStatusKey(item.status) === "cancelled").length;
  const noShowCount = appointments.filter((item) => resolveAppointmentStatusKey(item.status) === "no_show").length;

  return {
    appointmentsCount,
    visitsCount,
    conversionRate: Math.max(0, Math.min(100, conversionRate)),
    completionRate: Math.max(0, Math.min(100, completionRate)),
    cancelledCount,
    noShowCount,
    unattendedCount: Math.max(0, appointmentsCount - completedAppointments - cancelledCount),
  };
}

export function buildPatientGenderDistribution(patients: PatientResponseDto[]): CountItem[] {
  const map = new Map<string, number>();
  patients.forEach((item) => {
    const label = getGenderLabel(item.gender);
    map.set(label, (map.get(label) ?? 0) + 1);
  });
  return [...map.entries()].map(([label, count], index) => ({ id: `gender-${index}`, label, count }));
}

export function buildAgeGroups(patients: PatientResponseDto[]): CountItem[] {
  const buckets: Array<{ id: string; label: string; min: number; max: number }> = [
    { id: "age-0-17", label: "أقل من 18", min: 0, max: 17 },
    { id: "age-18-30", label: "18 - 30", min: 18, max: 30 },
    { id: "age-31-45", label: "31 - 45", min: 31, max: 45 },
    { id: "age-46-60", label: "46 - 60", min: 46, max: 60 },
    { id: "age-61-plus", label: "61+", min: 61, max: 150 },
  ];

  const counts = buckets.map((bucket) => ({ ...bucket, count: 0 }));
  patients.forEach((patient) => {
    const age = calculateAge(patient.dateOfBirth);
    if (age === null) return;
    const bucket = counts.find((item) => age >= item.min && age <= item.max);
    if (!bucket) return;
    bucket.count += 1;
  });

  return counts.map((item) => ({ id: item.id, label: item.label, count: item.count }));
}
