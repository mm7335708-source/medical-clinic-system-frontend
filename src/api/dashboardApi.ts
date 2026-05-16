import type {
  DashboardAppointmentItem,
  DashboardAppointmentsVsVisitsDto,
  DashboardClinicActivityItem,
  DashboardDailyPerformanceDto,
  DashboardRankItem,
  DashboardSnapshot,
  DashboardStatusCountItem,
  DashboardSummaryDto,
  DashboardVisitsSummaryDto,
} from "../types/dashboard";
import { normalizeDateOnly, normalizeTimeOnly, safeNumber, safePercent } from "../types/dashboard";
import { unwrapApiResponse } from "./apiResponse";
import { httpClient } from "./httpClient";

type UnknownRecord = Record<string, unknown>;

function isObject(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null;
}

function unwrapData<T = unknown>(value: unknown): T | unknown {
  if (!isObject(value)) return value;
  if ("data" in value) return value.data as T;
  if ("Data" in value) return value.Data as T;
  if ("item" in value) return value.item as T;
  if ("Item" in value) return value.Item as T;
  if ("result" in value) return value.result as T;
  if ("Result" in value) return value.Result as T;
  return value;
}

function normalizeSummary(raw: unknown): DashboardSummaryDto {
  const data = isObject(raw) ? raw : {};
  return {
    totalPatients: safeNumber(data.totalPatients ?? data.TotalPatients),
    totalDoctors: safeNumber(data.totalDoctors ?? data.TotalDoctors),
    totalAppointments: safeNumber(data.totalAppointments ?? data.TotalAppointments),
    todayAppointments: safeNumber(data.todayAppointments ?? data.TodayAppointments),
    pendingAppointments: safeNumber(data.pendingAppointments ?? data.PendingAppointments),
    confirmedAppointments: safeNumber(data.confirmedAppointments ?? data.ConfirmedAppointments),
    cancelledAppointments: safeNumber(data.cancelledAppointments ?? data.CancelledAppointments),
    completedAppointments: safeNumber(data.completedAppointments ?? data.CompletedAppointments),
  };
}

function normalizeVisitsSummary(raw: unknown): DashboardVisitsSummaryDto {
  const data = isObject(raw) ? raw : {};
  return {
    totalVisits: safeNumber(data.totalVisits ?? data.TotalVisits),
    todayVisits: safeNumber(data.todayVisits ?? data.TodayVisits),
    thisWeekVisits: safeNumber(data.thisWeekVisits ?? data.ThisWeekVisits),
    thisMonthVisits: safeNumber(data.thisMonthVisits ?? data.ThisMonthVisits),
  };
}

function normalizeAppointmentItem(raw: unknown): DashboardAppointmentItem | null {
  if (!isObject(raw)) return null;
  const rawId = raw.id ?? raw.Id;
  if (typeof rawId !== "string" && typeof rawId !== "number") return null;
  return {
    id: String(rawId),
    patientName: String(raw.patientName ?? raw.PatientName ?? ""),
    doctorName: String(raw.doctorName ?? raw.DoctorName ?? ""),
    clinicName: String(raw.clinicName ?? raw.ClinicName ?? ""),
    appointmentDate: normalizeDateOnly(String(raw.appointmentDate ?? raw.AppointmentDate ?? "")),
    startTime: normalizeTimeOnly(String(raw.startTime ?? raw.StartTime ?? "")),
    status: (raw.status ?? raw.Status ?? 0) as number | string,
    notes: String(raw.notes ?? raw.Notes ?? ""),
    patientVisitId: (() => {
      const value = raw.patientVisitId ?? raw.PatientVisitId;
      if (value === null || value === undefined) return null;
      return String(value);
    })(),
  };
}

function normalizeAppointmentCollection(raw: unknown): DashboardAppointmentItem[] {
  const source = Array.isArray(raw)
    ? raw
    : isObject(raw) && Array.isArray(raw.items)
      ? raw.items
      : isObject(raw) && Array.isArray(raw.Items)
        ? raw.Items
        : [];
  return source.map(normalizeAppointmentItem).filter((item): item is DashboardAppointmentItem => item !== null);
}

function normalizeStatusCollection(raw: unknown): DashboardStatusCountItem[] {
  const source = Array.isArray(raw)
    ? raw
    : isObject(raw) && Array.isArray(raw.items)
      ? raw.items
      : isObject(raw) && Array.isArray(raw.Items)
        ? raw.Items
        : [];
  return source
    .map((item) => {
      if (!isObject(item)) return null;
      return {
        status: (item.status ?? item.Status ?? item.key ?? item.Key ?? 0) as number | string,
        count: safeNumber(item.count ?? item.Count ?? item.total ?? item.Total),
      };
    })
    .filter((item): item is DashboardStatusCountItem => item !== null);
}

function normalizeDailyPerformance(raw: unknown): DashboardDailyPerformanceDto {
  const data = isObject(raw) ? raw : {};
  return {
    completionRate: safePercent(data.completionRate ?? data.CompletionRate),
    visitConversionRate: safePercent(data.visitConversionRate ?? data.VisitConversionRate),
    unattendedAppointments: safeNumber(data.unattendedAppointments ?? data.UnattendedAppointments),
    totalAppointments: safeNumber(data.totalAppointments ?? data.TotalAppointments),
    totalVisits: safeNumber(data.totalVisits ?? data.TotalVisits),
  };
}

function normalizeAppointmentsVsVisits(raw: unknown): DashboardAppointmentsVsVisitsDto {
  const data = isObject(raw) ? raw : {};
  return {
    appointments: safeNumber(data.appointments ?? data.Appointments),
    visits: safeNumber(data.visits ?? data.Visits),
    conversionRate: safePercent(data.conversionRate ?? data.ConversionRate),
    unattendedAppointments: safeNumber(data.unattendedAppointments ?? data.UnattendedAppointments),
  };
}

function normalizeRankCollection(raw: unknown): DashboardRankItem[] {
  const source = Array.isArray(raw)
    ? raw
    : isObject(raw) && Array.isArray(raw.items)
      ? raw.items
      : isObject(raw) && Array.isArray(raw.Items)
        ? raw.Items
        : [];
  const result: DashboardRankItem[] = [];
  source.forEach((item, index) => {
    if (!isObject(item)) return;
    const rawId = item.id ?? item.Id ?? item.doctorId ?? item.DoctorId ?? item.clinicId ?? item.ClinicId ?? item.name ?? item.Name;
    const subtitleRaw = item.subtitle ?? item.Subtitle;
    result.push({
      id: rawId ? String(rawId) : `rank-${index}`,
      name: String(item.name ?? item.Name ?? item.doctorName ?? item.DoctorName ?? item.clinicName ?? item.ClinicName ?? "—"),
      count: safeNumber(item.count ?? item.Count ?? item.total ?? item.Total ?? item.visits ?? item.Visits ?? item.appointments ?? item.Appointments),
      subtitle: subtitleRaw === null || subtitleRaw === undefined ? undefined : String(subtitleRaw),
    });
  });
  return result;
}

function normalizeClinicActivity(raw: unknown): DashboardClinicActivityItem[] {
  const source = Array.isArray(raw)
    ? raw
    : isObject(raw) && Array.isArray(raw.items)
      ? raw.items
      : isObject(raw) && Array.isArray(raw.Items)
        ? raw.Items
        : [];
  return source
    .map((item) => {
      if (!isObject(item)) return null;
      return {
        clinicId: String(item.clinicId ?? item.ClinicId ?? item.id ?? item.Id ?? ""),
        clinicName: String(item.clinicName ?? item.ClinicName ?? item.name ?? item.Name ?? "—"),
        appointmentsCount: safeNumber(item.appointmentsCount ?? item.AppointmentsCount ?? item.todayAppointments ?? item.TodayAppointments),
        visitsCount: safeNumber(item.visitsCount ?? item.VisitsCount ?? item.totalVisits ?? item.TotalVisits),
        todayVisits: safeNumber(item.todayVisits ?? item.TodayVisits),
      };
    })
    .filter((item): item is DashboardClinicActivityItem => Boolean(item?.clinicId));
}

export const dashboardApi = {
  async getSummary(): Promise<DashboardSummaryDto> {
    const raw = await httpClient.get<unknown>("/api/Dashboard/summary");
    return normalizeSummary(unwrapData(unwrapApiResponse(raw)));
  },

  async getTodayAppointments(): Promise<DashboardAppointmentItem[]> {
    const raw = await httpClient.get<unknown>("/api/Dashboard/today-appointments");
    return normalizeAppointmentCollection(unwrapData(unwrapApiResponse(raw)));
  },

  async getTodayAppointmentsByStatus(): Promise<DashboardStatusCountItem[]> {
    const raw = await httpClient.get<unknown>("/api/Dashboard/today-appointments-by-status");
    return normalizeStatusCollection(unwrapData(unwrapApiResponse(raw)));
  },

  async getUpcomingAppointments(): Promise<DashboardAppointmentItem[]> {
    const params = new URLSearchParams({ count: "10" });
    const raw = await httpClient.get<unknown>(`/api/Dashboard/upcoming-appointments?${params.toString()}`);
    return normalizeAppointmentCollection(unwrapData(unwrapApiResponse(raw)));
  },

  async getBusyDoctorsToday(): Promise<DashboardRankItem[]> {
    const params = new URLSearchParams({ count: "10" });
    const raw = await httpClient.get<unknown>(`/api/Dashboard/busy-doctors-today?${params.toString()}`);
    return normalizeRankCollection(unwrapData(unwrapApiResponse(raw)));
  },

  async getDailyPerformance(): Promise<DashboardDailyPerformanceDto> {
    const raw = await httpClient.get<unknown>("/api/Dashboard/daily-performance");
    return normalizeDailyPerformance(unwrapData(unwrapApiResponse(raw)));
  },

  async getClinicsActivity(): Promise<DashboardClinicActivityItem[]> {
    const raw = await httpClient.get<unknown>("/api/Dashboard/clinics-activity");
    return normalizeClinicActivity(unwrapData(unwrapApiResponse(raw)));
  },

  async getTodayVisits(): Promise<number> {
    const raw = await httpClient.get<unknown>("/api/Dashboard/today-visits");
    const unwrapped = unwrapData(unwrapApiResponse(raw));
    if (typeof unwrapped === "number" || typeof unwrapped === "string") return safeNumber(unwrapped);
    if (isObject(unwrapped)) return safeNumber(unwrapped.todayVisits ?? unwrapped.TodayVisits ?? unwrapped.count ?? unwrapped.Count);
    return 0;
  },

  async getVisitsSummary(): Promise<DashboardVisitsSummaryDto> {
    const raw = await httpClient.get<unknown>("/api/Dashboard/visits-summary");
    return normalizeVisitsSummary(unwrapData(unwrapApiResponse(raw)));
  },

  async getAppointmentsVsVisits(): Promise<DashboardAppointmentsVsVisitsDto> {
    const raw = await httpClient.get<unknown>("/api/Dashboard/appointments-vs-visits");
    return normalizeAppointmentsVsVisits(unwrapData(unwrapApiResponse(raw)));
  },

  async getBusyClinicsToday(): Promise<DashboardRankItem[]> {
    const params = new URLSearchParams({ count: "10" });
    const raw = await httpClient.get<unknown>(`/api/Dashboard/busy-clinics-today?${params.toString()}`);
    return normalizeRankCollection(unwrapData(unwrapApiResponse(raw)));
  },
};

export async function getDashboardSnapshot(): Promise<DashboardSnapshot> {
  const [
    summary,
    visitsSummary,
    todayAppointments,
    upcomingAppointments,
    todayAppointmentsByStatus,
    dailyPerformance,
    appointmentsVsVisits,
    busyDoctorsToday,
    busyClinicsToday,
    clinicsActivity,
  ] = await Promise.all([
    dashboardApi.getSummary(),
    dashboardApi.getVisitsSummary(),
    dashboardApi.getTodayAppointments(),
    dashboardApi.getUpcomingAppointments(),
    dashboardApi.getTodayAppointmentsByStatus(),
    dashboardApi.getDailyPerformance(),
    dashboardApi.getAppointmentsVsVisits(),
    dashboardApi.getBusyDoctorsToday(),
    dashboardApi.getBusyClinicsToday(),
    dashboardApi.getClinicsActivity(),
  ]);

  return {
    summary,
    visitsSummary,
    todayAppointments,
    upcomingAppointments,
    todayAppointmentsByStatus,
    dailyPerformance,
    appointmentsVsVisits,
    busyDoctorsToday,
    busyClinicsToday,
    clinicsActivity,
  };
}
