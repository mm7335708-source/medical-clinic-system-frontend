export type DashboardSummaryDto = {
  totalPatients: number;
  totalDoctors: number;
  totalAppointments: number;
  todayAppointments: number;
  pendingAppointments: number;
  confirmedAppointments: number;
  cancelledAppointments: number;
  completedAppointments: number;
};

export type DashboardVisitsSummaryDto = {
  totalVisits: number;
  todayVisits: number;
  thisWeekVisits: number;
  thisMonthVisits: number;
};

export type DashboardAppointmentItem = {
  id: string;
  patientName: string;
  doctorName: string;
  clinicName: string;
  appointmentDate: string;
  startTime: string;
  status: number | string;
  notes: string;
  patientVisitId: string | null;
};

export type DashboardStatusCountItem = {
  status: number | string;
  count: number;
};

export type DashboardDailyPerformanceDto = {
  completionRate: number;
  visitConversionRate: number;
  unattendedAppointments: number;
  totalAppointments: number;
  totalVisits: number;
};

export type DashboardAppointmentsVsVisitsDto = {
  appointments: number;
  visits: number;
  conversionRate: number;
  unattendedAppointments: number;
};

export type DashboardRankItem = {
  id: string;
  name: string;
  count: number;
  subtitle?: string;
};

export type DashboardClinicActivityItem = {
  clinicId: string;
  clinicName: string;
  appointmentsCount: number;
  visitsCount: number;
  todayVisits: number;
};

export type DashboardSnapshot = {
  summary: DashboardSummaryDto;
  visitsSummary: DashboardVisitsSummaryDto;
  todayAppointments: DashboardAppointmentItem[];
  upcomingAppointments: DashboardAppointmentItem[];
  todayAppointmentsByStatus: DashboardStatusCountItem[];
  dailyPerformance: DashboardDailyPerformanceDto;
  appointmentsVsVisits: DashboardAppointmentsVsVisitsDto;
  busyDoctorsToday: DashboardRankItem[];
  busyClinicsToday: DashboardRankItem[];
  clinicsActivity: DashboardClinicActivityItem[];
};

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
  const match = trimmed.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return "";
  return `${match[1].padStart(2, "0")}:${match[2]}`;
}

export function safeNumber(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

export function safePercent(value: unknown): number {
  const normalized = safeNumber(value);
  if (normalized < 0) return 0;
  if (normalized > 100) return 100;
  return normalized;
}
