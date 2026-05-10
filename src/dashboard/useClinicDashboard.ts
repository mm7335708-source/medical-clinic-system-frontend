import { useEffect, useMemo, useState } from "react";
import { appointmentsApi } from "../api/appointmentsApi";
import { clinicsApi } from "../api/clinicsApi";
import { doctorsApi } from "../api/doctorsApi";
import { patientVisitsApi } from "../api/patientVisitsApi";
import { dashboardPreview } from "../data/dashboardPreview";
import type { AppointmentResponseDto } from "../types/appointment";
import { getStatusMeta } from "../types/appointment";
import type { PatientVisitResponseDto } from "../types/patientVisit";
import { normalizeDateOnly } from "../types/patientVisit";

export type BusyDoctorItem = {
  id: string;
  name: string;
  count: number;
  subtitle?: string;
};

export type ClinicDashboardModel = {
  todayDateOnly: string;
  clinicId: string;
  clinicName: string;
  totalPatients: number;
  totalDoctors: number;
  totalAppointments: number;
  todayAppointmentsCount: number;
  pendingAppointmentsCount: number;
  confirmedAppointmentsCount: number;
  cancelledAppointmentsCount: number;
  completedAppointmentsCount: number;
  noShowAppointmentsCount: number;
  totalVisits: number;
  todayVisits: number;
  thisWeekVisits: number;
  thisMonthVisits: number;
  completionRate: number;
  visitConversionRate: number;
  unattendedAppointments: number;
  todayAppointments: AppointmentResponseDto[];
  upcomingAppointments: AppointmentResponseDto[];
  recentVisits: PatientVisitResponseDto[];
  busyDoctors: BusyDoctorItem[];
  clinicActivity: {
    appointmentsToday: number;
    visitsToday: number;
    followUpsToday: number;
  };
};

type UseClinicDashboardResult = {
  model: ClinicDashboardModel | null;
  isLoading: boolean;
  isUsingFallback: boolean;
  errorMessage: string | null;
  roleLabel: string;
};

function getTodayDateOnly(): string {
  const now = new Date();
  const year = String(now.getFullYear());
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getWeekStartDateOnly(today: string): string {
  const [yearText, monthText, dayText] = today.split("-");
  const date = new Date(Number(yearText), Number(monthText) - 1, Number(dayText));
  const dayOfWeek = date.getDay();
  date.setDate(date.getDate() - dayOfWeek);
  const year = String(date.getFullYear());
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getMonthStartDateOnly(today: string): string {
  const [yearText, monthText] = today.split("-");
  return `${yearText}-${monthText}-01`;
}

function getSafePercent(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (value >= 100) return 100;
  return Math.round(value);
}

function isFutureOrRemainingToday(item: AppointmentResponseDto, today: string, nowMinutes: number): boolean {
  if (item.appointmentDate > today) return true;
  if (item.appointmentDate < today) return false;
  const [hourText, minuteText] = item.startTime.split(":");
  const hour = Number(hourText);
  const minute = Number(minuteText);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return false;
  const slotMinutes = hour * 60 + minute;
  return slotMinutes >= nowMinutes;
}

function mapPreviewToAppointments(clinicId: string): AppointmentResponseDto[] {
  return dashboardPreview.todayAppointments.concat(dashboardPreview.upcomingAppointments).map((item) => ({
    id: item.id,
    doctorId: item.doctorName,
    doctorName: item.doctorName,
    patientId: item.patientName,
    patientName: item.patientName,
    clinicId: clinicId || item.clinicName,
    clinicName: item.clinicName,
    appointmentDate: item.appointmentDate,
    startTime: item.startTime,
    status: item.status,
    notes: item.notes,
    cancellationReason: "",
    patientVisitId: item.patientVisitId,
    isLockedByVisit: Boolean(item.patientVisitId),
  }));
}

export function useClinicDashboardData(): UseClinicDashboardResult {
  const [model, setModel] = useState<ClinicDashboardModel | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isUsingFallback, setIsUsingFallback] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const userRole = String(import.meta.env.VITE_USER_ROLE ?? "clinic_staff").trim().toLowerCase();
  const clinicScopeIdFromEnv = String(import.meta.env.VITE_CLINIC_SCOPE_ID ?? "").trim();
  const clinicScopeNameFromEnv = String(import.meta.env.VITE_CLINIC_SCOPE_NAME ?? "").trim();

  useEffect(() => {
    async function loadClinicDashboard() {
      setIsLoading(true);
      setErrorMessage(null);
      setIsUsingFallback(false);

      try {
        const [clinics, doctors, allAppointments] = await Promise.all([
          clinicsApi.getAll(),
          doctorsApi.getAll(),
          appointmentsApi.getAll(),
        ]);

        const resolvedClinicId =
          (clinicScopeIdFromEnv && clinics.some((item) => item.id === clinicScopeIdFromEnv) ? clinicScopeIdFromEnv : "") ||
          clinics[0]?.id ||
          allAppointments[0]?.clinicId ||
          "";

        if (!resolvedClinicId) {
          throw new Error("تعذر تحديد نطاق العيادة الحالية.");
        }

        const resolvedClinicName =
          clinicScopeNameFromEnv ||
          clinics.find((item) => item.id === resolvedClinicId)?.clinicName ||
          allAppointments.find((item) => item.clinicId === resolvedClinicId)?.clinicName ||
          "العيادة الحالية";

        const clinicAppointments = allAppointments.filter((item) => item.clinicId === resolvedClinicId);

        let clinicVisits: PatientVisitResponseDto[] = [];
        try {
          clinicVisits = await patientVisitsApi.getByClinicId(resolvedClinicId);
        } catch {
          clinicVisits = [];
        }

        const doctorsInClinic = doctors.filter((item) => item.clinicId === resolvedClinicId);
        const doctorMeta = new Map(doctorsInClinic.map((item) => [item.id, item]));

        const today = getTodayDateOnly();
        const weekStart = getWeekStartDateOnly(today);
        const monthStart = getMonthStartDateOnly(today);
        const now = new Date();
        const nowMinutes = now.getHours() * 60 + now.getMinutes();

        const todayAppointments = clinicAppointments
          .filter((item) => item.appointmentDate === today)
          .sort((a, b) => (a.startTime > b.startTime ? 1 : -1));

        const upcomingAppointments = clinicAppointments
          .filter((item) => isFutureOrRemainingToday(item, today, nowMinutes) && getStatusMeta(item.status).key !== "cancelled")
          .sort((a, b) => {
            if (a.appointmentDate === b.appointmentDate) return a.startTime > b.startTime ? 1 : -1;
            return a.appointmentDate > b.appointmentDate ? 1 : -1;
          })
          .slice(0, 12);

        const statusCounts = {
          scheduled: clinicAppointments.filter((item) => getStatusMeta(item.status).key === "scheduled").length,
          confirmed: clinicAppointments.filter((item) => getStatusMeta(item.status).key === "confirmed").length,
          cancelled: clinicAppointments.filter((item) => getStatusMeta(item.status).key === "cancelled").length,
          completed: clinicAppointments.filter((item) => getStatusMeta(item.status).key === "completed").length,
          noShow: clinicAppointments.filter((item) => getStatusMeta(item.status).key === "no_show").length,
        };

        const todayVisits = clinicVisits.filter((item) => normalizeDateOnly(item.visitDate) === today);
        const weekVisits = clinicVisits.filter((item) => {
          const value = normalizeDateOnly(item.visitDate);
          return value >= weekStart && value <= today;
        });
        const monthVisits = clinicVisits.filter((item) => {
          const value = normalizeDateOnly(item.visitDate);
          return value >= monthStart && value <= today;
        });

        const uniquePatientIds = new Set<string>();
        clinicAppointments.forEach((item) => uniquePatientIds.add(item.patientId));
        clinicVisits.forEach((item) => uniquePatientIds.add(item.patientId));

        const completionRate =
          todayAppointments.length > 0
            ? getSafePercent(
                (todayAppointments.filter((item) => getStatusMeta(item.status).key === "completed").length / todayAppointments.length) * 100,
              )
            : 0;

        const visitConversionRate =
          todayAppointments.length > 0 ? getSafePercent((todayVisits.length / todayAppointments.length) * 100) : 0;

        const unattendedAppointments = Math.max(
          0,
          todayAppointments.length -
            todayAppointments.filter((item) => {
              const key = getStatusMeta(item.status).key;
              return key === "completed" || key === "cancelled";
            }).length,
        );

        const doctorCounts = new Map<string, number>();
        todayAppointments.forEach((item) => {
          doctorCounts.set(item.doctorId, (doctorCounts.get(item.doctorId) ?? 0) + 1);
        });

        const busyDoctors = [...doctorCounts.entries()]
          .map(([doctorId, count]) => ({
            id: doctorId,
            name: doctorMeta.get(doctorId)?.fullName ?? todayAppointments.find((item) => item.doctorId === doctorId)?.doctorName ?? "—",
            count,
            subtitle: doctorMeta.get(doctorId)?.specialtyName || undefined,
          }))
          .sort((a, b) => (b.count === a.count ? a.name.localeCompare(b.name, "ar") : b.count - a.count))
          .slice(0, 6);

        const followUpsToday = clinicVisits.filter((item) => normalizeDateOnly(item.followUpDate) === today).length;

        setModel({
          todayDateOnly: today,
          clinicId: resolvedClinicId,
          clinicName: resolvedClinicName,
          totalPatients: uniquePatientIds.size,
          totalDoctors: doctorsInClinic.length,
          totalAppointments: clinicAppointments.length,
          todayAppointmentsCount: todayAppointments.length,
          pendingAppointmentsCount: statusCounts.scheduled,
          confirmedAppointmentsCount: statusCounts.confirmed,
          cancelledAppointmentsCount: statusCounts.cancelled,
          completedAppointmentsCount: statusCounts.completed,
          noShowAppointmentsCount: statusCounts.noShow,
          totalVisits: clinicVisits.length,
          todayVisits: todayVisits.length,
          thisWeekVisits: weekVisits.length,
          thisMonthVisits: monthVisits.length,
          completionRate,
          visitConversionRate,
          unattendedAppointments,
          todayAppointments,
          upcomingAppointments,
          recentVisits: [...clinicVisits]
            .sort((a, b) => {
              const first = normalizeDateOnly(a.visitDate);
              const second = normalizeDateOnly(b.visitDate);
              return first < second ? 1 : -1;
            })
            .slice(0, 10),
          busyDoctors,
          clinicActivity: {
            appointmentsToday: todayAppointments.length,
            visitsToday: todayVisits.length,
            followUpsToday,
          },
        });
      } catch (error) {
        const fallbackClinicName = clinicScopeNameFromEnv || "العيادة الحالية";
        const previewAppointments = mapPreviewToAppointments(clinicScopeIdFromEnv);
        const today = getTodayDateOnly();

        setModel({
          todayDateOnly: today,
          clinicId: clinicScopeIdFromEnv || "preview-clinic",
          clinicName: fallbackClinicName,
          totalPatients: dashboardPreview.summary.totalPatients,
          totalDoctors: dashboardPreview.summary.totalDoctors,
          totalAppointments: dashboardPreview.summary.totalAppointments,
          todayAppointmentsCount: dashboardPreview.summary.todayAppointments,
          pendingAppointmentsCount: dashboardPreview.summary.pendingAppointments,
          confirmedAppointmentsCount: dashboardPreview.summary.confirmedAppointments,
          cancelledAppointmentsCount: dashboardPreview.summary.cancelledAppointments,
          completedAppointmentsCount: dashboardPreview.summary.completedAppointments,
          noShowAppointmentsCount: 0,
          totalVisits: dashboardPreview.visitsSummary.totalVisits,
          todayVisits: dashboardPreview.visitsSummary.todayVisits,
          thisWeekVisits: dashboardPreview.visitsSummary.thisWeekVisits,
          thisMonthVisits: dashboardPreview.visitsSummary.thisMonthVisits,
          completionRate: getSafePercent(dashboardPreview.dailyPerformance.completionRate),
          visitConversionRate: getSafePercent(dashboardPreview.dailyPerformance.visitConversionRate),
          unattendedAppointments: dashboardPreview.dailyPerformance.unattendedAppointments,
          todayAppointments: previewAppointments.filter((item) => item.appointmentDate === today),
          upcomingAppointments: previewAppointments.filter((item) => item.appointmentDate >= today).slice(0, 12),
          recentVisits: [],
          busyDoctors: dashboardPreview.busyDoctorsToday,
          clinicActivity: {
            appointmentsToday: dashboardPreview.summary.todayAppointments,
            visitsToday: dashboardPreview.visitsSummary.todayVisits,
            followUpsToday: 0,
          },
        });

        setIsUsingFallback(true);
        const message = error instanceof Error ? error.message : "تعذر تحميل بيانات لوحة التشغيل.";
        setErrorMessage(`تعذر الاتصال بواجهات العيادة (${message})، وتم عرض بيانات احتياطية داخل نطاق لوحة العيادة.`);
      } finally {
        setIsLoading(false);
      }
    }

    void loadClinicDashboard();
  }, [clinicScopeIdFromEnv, clinicScopeNameFromEnv]);

  const roleLabel = useMemo(() => {
    if (userRole === "doctor") return "طبيب";
    if (userRole === "receptionist") return "الاستقبال";
    if (userRole === "admin") return "مدير العيادة";
    return "طاقم العيادة";
  }, [userRole]);

  return {
    model,
    isLoading,
    isUsingFallback,
    errorMessage,
    roleLabel,
  };
}
