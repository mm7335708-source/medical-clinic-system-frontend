import { useEffect, useMemo, useState } from "react";
import { appointmentsApi } from "../api/appointmentsApi";
import { clinicsApi } from "../api/clinicsApi";
import { doctorsApi } from "../api/doctorsApi";
import { patientsApi } from "../api/patientsApi";
import { patientVisitsApi } from "../api/patientVisitsApi";
import { getReportsPreviewDataset } from "../data/reportsPreview";
import type { AppointmentResponseDto, AppointmentStatusValue } from "../types/appointment";
import type { ClinicResponseDto } from "../types/clinic";
import type { DoctorResponseDto } from "../types/doctor";
import type { PatientResponseDto } from "../types/patient";
import type { PatientVisitResponseDto } from "../types/patientVisit";

export type SourceKind = "real" | "demo";

export type ReportsSourceMap = {
  clinics: SourceKind;
  doctors: SourceKind;
  patients: SourceKind;
  appointments: SourceKind;
  visits: SourceKind;
};

export type ReportsClinicScope = {
  clinicId: string;
  clinicName: string;
  isLocked: boolean;
};

export type ReportsDataset = {
  clinics: ClinicResponseDto[];
  doctors: DoctorResponseDto[];
  patients: PatientResponseDto[];
  appointments: AppointmentResponseDto[];
  visits: PatientVisitResponseDto[];
  sources: ReportsSourceMap;
  sourceNotice: string | null;
  scope: ReportsClinicScope;
  isLoading: boolean;
};

export type ReportFilters = {
  fromDate: string;
  toDate: string;
  clinicId: string;
  doctorId: string;
  appointmentStatus: string;
};

export function getTodayDateOnly(): string {
  const now = new Date();
  const year = String(now.getFullYear());
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function daysAgoDateOnly(days: number): string {
  const now = new Date();
  now.setDate(now.getDate() - days);
  const year = String(now.getFullYear());
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function clampPercent(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  if (value >= 100) return 100;
  return Math.round(value);
}

export function normalizeDateOnly(value: string | null | undefined): string {
  if (!value) return "";
  const match = String(value).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return "";
  return `${match[1]}-${match[2]}-${match[3]}`;
}

export function withinDateRange(value: string, fromDate: string, toDate: string): boolean {
  const normalized = normalizeDateOnly(value);
  if (!normalized) return false;
  if (fromDate && normalized < fromDate) return false;
  if (toDate && normalized > toDate) return false;
  return true;
}

export function resolveAppointmentStatusKey(status: AppointmentStatusValue): string {
  if (typeof status === "number") {
    if (status === 2) return "confirmed";
    if (status === 3) return "completed";
    if (status === 4) return "cancelled";
    if (status === 5) return "no_show";
    return "scheduled";
  }

  const normalized = String(status).trim().toLowerCase();
  if (normalized.includes("confirm")) return "confirmed";
  if (normalized.includes("complete")) return "completed";
  if (normalized.includes("cancel")) return "cancelled";
  if (normalized.includes("show")) return "no_show";
  return "scheduled";
}

export function isCompletedAppointment(status: AppointmentStatusValue): boolean {
  return resolveAppointmentStatusKey(status) === "completed";
}

export function isCancelledAppointment(status: AppointmentStatusValue): boolean {
  return resolveAppointmentStatusKey(status) === "cancelled";
}

function isNonEmptyArray<T>(value: T[]): boolean {
  return Array.isArray(value) && value.length > 0;
}

function withFallback<T>(value: PromiseSettledResult<T[]>, fallback: T[], markAsDemo: () => void): T[] {
  if (value.status === "fulfilled" && isNonEmptyArray(value.value)) return value.value;
  markAsDemo();
  return fallback;
}

function inferClinicScope(
  clinics: ClinicResponseDto[],
  appointments: AppointmentResponseDto[],
  clinicScopeIdEnv: string,
  clinicScopeNameEnv: string,
): ReportsClinicScope {
  const isLocked = Boolean(clinicScopeIdEnv);
  const fallbackClinicId = clinics[0]?.id || appointments[0]?.clinicId || "";
  const hasEnvClinic = clinicScopeIdEnv && (clinics.some((item) => item.id === clinicScopeIdEnv) || appointments.some((item) => item.clinicId === clinicScopeIdEnv));
  const clinicId = hasEnvClinic ? clinicScopeIdEnv : fallbackClinicId;

  const clinicName =
    clinicScopeNameEnv ||
    clinics.find((item) => item.id === clinicId)?.clinicName ||
    appointments.find((item) => item.clinicId === clinicId)?.clinicName ||
    "العيادة الحالية";

  return {
    clinicId,
    clinicName,
    isLocked,
  };
}

function buildSourceNotice(sources: ReportsSourceMap): string | null {
  const demoKeys = (Object.keys(sources) as (keyof ReportsSourceMap)[]).filter((key) => sources[key] === "demo");
  if (demoKeys.length === 0) return null;

  const labelByKey: Record<keyof ReportsSourceMap, string> = {
    clinics: "العيادات",
    doctors: "الأطباء",
    patients: "المرضى",
    appointments: "المواعيد",
    visits: "الزيارات",
  };

  const labels = demoKeys.map((key) => labelByKey[key]).join("، ");
  return `تم استخدام بيانات تجريبية احتياطية في: ${labels}.`;
}

export function useReportsDataset(): ReportsDataset {
  const clinicScopeIdEnv = String(import.meta.env.VITE_CLINIC_SCOPE_ID ?? "").trim();
  const clinicScopeNameEnv = String(import.meta.env.VITE_CLINIC_SCOPE_NAME ?? "").trim();

  const [clinics, setClinics] = useState<ClinicResponseDto[]>([]);
  const [doctors, setDoctors] = useState<DoctorResponseDto[]>([]);
  const [patients, setPatients] = useState<PatientResponseDto[]>([]);
  const [appointments, setAppointments] = useState<AppointmentResponseDto[]>([]);
  const [visits, setVisits] = useState<PatientVisitResponseDto[]>([]);
  const [sources, setSources] = useState<ReportsSourceMap>({
    clinics: "real",
    doctors: "real",
    patients: "real",
    appointments: "real",
    visits: "real",
  });
  const [sourceNotice, setSourceNotice] = useState<string | null>(null);
  const [scope, setScope] = useState<ReportsClinicScope>({
    clinicId: "",
    clinicName: clinicScopeNameEnv || "العيادة الحالية",
    isLocked: Boolean(clinicScopeIdEnv),
  });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function load() {
      setIsLoading(true);
      const preview = getReportsPreviewDataset();

      const nextSources: ReportsSourceMap = {
        clinics: "real",
        doctors: "real",
        patients: "real",
        appointments: "real",
        visits: "real",
      };

      const markDemo = (key: keyof ReportsSourceMap) => {
        nextSources[key] = "demo";
      };

      const [clinicsResult, doctorsResult, patientsResult, appointmentsResult, visitsResult] = await Promise.allSettled([
        clinicsApi.getAll(),
        doctorsApi.getAll(),
        patientsApi.getAll(),
        appointmentsApi.getAll(),
        patientVisitsApi.getAll(),
      ]);

      const nextClinics = withFallback(clinicsResult, preview.clinics, () => markDemo("clinics"));
      const nextDoctors = withFallback(doctorsResult, preview.doctors, () => markDemo("doctors"));
      const nextPatients = withFallback(patientsResult, preview.patients, () => markDemo("patients"));
      const nextAppointments = withFallback(appointmentsResult, preview.appointments, () => markDemo("appointments"));
      const nextVisits = withFallback(visitsResult, preview.visits, () => markDemo("visits"));

      setClinics(nextClinics);
      setDoctors(nextDoctors);
      setPatients(nextPatients);
      setAppointments(nextAppointments);
      setVisits(nextVisits);
      setSources(nextSources);

      const inferredScope = inferClinicScope(nextClinics, nextAppointments, clinicScopeIdEnv, clinicScopeNameEnv);
      setScope(inferredScope);
      setSourceNotice(buildSourceNotice(nextSources));
      setIsLoading(false);
    }

    void load();
  }, [clinicScopeIdEnv, clinicScopeNameEnv]);

  const filteredDoctors = useMemo(() => {
    if (!scope.clinicId) return doctors;
    return doctors.filter((item) => item.clinicId === scope.clinicId);
  }, [doctors, scope.clinicId]);

  const filteredAppointments = useMemo(() => {
    if (!scope.clinicId) return appointments;
    return appointments.filter((item) => item.clinicId === scope.clinicId);
  }, [appointments, scope.clinicId]);

  const filteredVisits = useMemo(() => {
    if (!scope.clinicId) return visits;
    return visits.filter((item) => item.clinicId === scope.clinicId);
  }, [visits, scope.clinicId]);

  const filteredPatients = useMemo(() => {
    if (!scope.clinicId) return patients;
    const patientIds = new Set<string>();
    filteredAppointments.forEach((item) => patientIds.add(item.patientId));
    filteredVisits.forEach((item) => patientIds.add(item.patientId));
    return patients.filter((item) => patientIds.has(item.id));
  }, [patients, filteredAppointments, filteredVisits, scope.clinicId]);

  return {
    clinics: scope.isLocked && scope.clinicId ? clinics.filter((item) => item.id === scope.clinicId) : clinics,
    doctors: scope.isLocked ? filteredDoctors : doctors,
    patients: scope.isLocked ? filteredPatients : patients,
    appointments: scope.isLocked ? filteredAppointments : appointments,
    visits: scope.isLocked ? filteredVisits : visits,
    sources,
    sourceNotice,
    scope,
    isLoading,
  };
}
