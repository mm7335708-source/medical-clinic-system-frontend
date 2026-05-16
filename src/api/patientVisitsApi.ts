import type {
  PatientVisitFilterRequest,
  PatientVisitResponseDto,
  PatientVisitsQueryResult,
  PatientVisitUpsertDto,
} from "../types/patientVisit";
import { normalizeDateOnly, toBackendDateEnd, toBackendDateStart } from "../types/patientVisit";
import { unwrapApiResponse } from "./apiResponse";
import { httpClient } from "./httpClient";
import { normalizePagedResult } from "./paged";

type UnknownRecord = Record<string, unknown>;

function isObject(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null;
}

function normalizeGuid(value: unknown): string {
  if (typeof value === "string" || typeof value === "number") return String(value);
  return "";
}

function normalizeNullableGuid(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "string" || typeof value === "number") {
    const normalized = String(value).trim();
    return normalized ? normalized : null;
  }
  return null;
}

function normalizeOptionalText(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value);
}

function unwrapData<T = unknown>(value: unknown): T | unknown {
  if (!isObject(value)) return value;
  if ("data" in value) return value.data as T;
  if ("Data" in value) return value.Data as T;
  return value;
}

function normalizeVisit(value: unknown): PatientVisitResponseDto | null {
  if (!isObject(value)) return null;
  const rawId = value.id ?? value.Id;
  if (typeof rawId !== "string" && typeof rawId !== "number") return null;

  return {
    id: String(rawId),
    patientId: normalizeGuid(value.patientId ?? value.PatientId),
    patientName: String(value.patientName ?? value.PatientName ?? ""),
    doctorId: normalizeGuid(value.doctorId ?? value.DoctorId),
    doctorName: String(value.doctorName ?? value.DoctorName ?? ""),
    clinicId: normalizeGuid(value.clinicId ?? value.ClinicId),
    clinicName: String(value.clinicName ?? value.ClinicName ?? ""),
    appointmentId: normalizeNullableGuid(value.appointmentId ?? value.AppointmentId),
    visitDate: normalizeDateOnly(String(value.visitDate ?? value.VisitDate ?? "")),
    chiefComplaint: String(value.chiefComplaint ?? value.ChiefComplaint ?? ""),
    diagnosis: normalizeOptionalText(value.diagnosis ?? value.Diagnosis),
    treatmentPlan: normalizeOptionalText(value.treatmentPlan ?? value.TreatmentPlan),
    prescription: normalizeOptionalText(value.prescription ?? value.Prescription),
    notes: normalizeOptionalText(value.notes ?? value.Notes),
    followUpDate: normalizeDateOnly(String(value.followUpDate ?? value.FollowUpDate ?? "")),
  };
}

function normalizeCollection(value: unknown): PatientVisitResponseDto[] {
  const source = Array.isArray(value)
    ? value
    : isObject(value) && Array.isArray(value.items)
      ? value.items
      : isObject(value) && Array.isArray(value.Items)
        ? value.Items
        : [];

  return source.map(normalizeVisit).filter((item): item is PatientVisitResponseDto => item !== null);
}

function toQueryString(filter: PatientVisitFilterRequest): string {
  const params = new URLSearchParams();
  if (filter.patientId?.trim()) params.set("PatientId", filter.patientId.trim());
  if (filter.doctorId?.trim()) params.set("DoctorId", filter.doctorId.trim());
  if (filter.clinicId?.trim()) params.set("ClinicId", filter.clinicId.trim());
  if (filter.appointmentId?.trim()) params.set("AppointmentId", filter.appointmentId.trim());
  if (filter.fromDate?.trim()) params.set("FromDate", toBackendDateStart(filter.fromDate.trim()));
  if (filter.toDate?.trim()) params.set("ToDate", toBackendDateEnd(filter.toDate.trim()));
  if (filter.chiefComplaint?.trim()) params.set("ChiefComplaint", filter.chiefComplaint.trim());
  if (filter.diagnosis?.trim()) params.set("Diagnosis", filter.diagnosis.trim());
  params.set("PageNumber", String(filter.pageNumber));
  params.set("PageSize", String(filter.pageSize));
  return params.toString();
}

function applyLocalFilter(source: PatientVisitResponseDto[], filter: PatientVisitFilterRequest): PatientVisitsQueryResult {
  const normalizedComplaint = filter.chiefComplaint?.trim().toLowerCase() ?? "";
  const normalizedDiagnosis = filter.diagnosis?.trim().toLowerCase() ?? "";
  const normalizedFrom = normalizeDateOnly(filter.fromDate);
  const normalizedTo = normalizeDateOnly(filter.toDate);

  const filtered = source.filter((visit) => {
    if (filter.patientId && visit.patientId !== filter.patientId) return false;
    if (filter.doctorId && visit.doctorId !== filter.doctorId) return false;
    if (filter.clinicId && visit.clinicId !== filter.clinicId) return false;
    if (normalizedFrom && visit.visitDate < normalizedFrom) return false;
    if (normalizedTo && visit.visitDate > normalizedTo) return false;
    if (normalizedComplaint && !visit.chiefComplaint.toLowerCase().includes(normalizedComplaint)) return false;
    if (normalizedDiagnosis && !visit.diagnosis.toLowerCase().includes(normalizedDiagnosis)) return false;
    return true;
  });

  const start = (filter.pageNumber - 1) * filter.pageSize;
  const paged = filtered.slice(start, start + filter.pageSize);
  return {
    items: paged,
    totalCount: filtered.length,
    pageNumber: filter.pageNumber,
    pageSize: filter.pageSize,
  };
}

export const patientVisitsApi = {
  async getAll(): Promise<PatientVisitResponseDto[]> {
    const params = new URLSearchParams({
      PageNumber: "1",
      PageSize: "1000",
    });
    const raw = await httpClient.get<unknown>(`/api/patient-visits/paged?${params.toString()}`);
    const normalizedPaged = normalizePagedResult<unknown>(raw);
    return normalizeCollection(normalizedPaged.items);
  },

  async getById(id: string): Promise<PatientVisitResponseDto> {
    const raw = await httpClient.get<unknown>(`/api/patient-visits/${id}`);
    const normalized = normalizeVisit(unwrapData(unwrapApiResponse(raw)));
    if (!normalized) throw new Error("???? ????? ?????? ???????.");
    return normalized;
  },

  async getByPatientId(patientId: string): Promise<PatientVisitResponseDto[]> {
    const raw = await httpClient.get<unknown>(`/api/patient-visits/by-patient/${patientId}`);
    return normalizeCollection(unwrapData(unwrapApiResponse(raw)));
  },

  async getByDoctorId(doctorId: string): Promise<PatientVisitResponseDto[]> {
    const raw = await httpClient.get<unknown>(`/api/patient-visits/by-doctor/${doctorId}`);
    return normalizeCollection(unwrapData(unwrapApiResponse(raw)));
  },

  async getByClinicId(clinicId: string): Promise<PatientVisitResponseDto[]> {
    const raw = await httpClient.get<unknown>(`/api/patient-visits/by-clinic/${clinicId}`);
    return normalizeCollection(unwrapData(unwrapApiResponse(raw)));
  },

  async getByDateRange(fromDate: string, toDate: string): Promise<PatientVisitResponseDto[]> {
    const params = new URLSearchParams({
      fromDate: toBackendDateStart(fromDate),
      toDate: toBackendDateEnd(toDate),
    });
    const raw = await httpClient.get<unknown>(`/api/patient-visits/by-date?${params.toString()}`);
    return normalizeCollection(unwrapData(unwrapApiResponse(raw)));
  },

  async getPaged(pageNumber: number, pageSize: number): Promise<PatientVisitsQueryResult> {
    const params = new URLSearchParams({
      PageNumber: String(pageNumber),
      PageSize: String(pageSize),
    });
    const raw = await httpClient.get<unknown>(`/api/patient-visits/paged?${params.toString()}`);
    const normalizedPaged = normalizePagedResult<unknown>(raw);
    const items = normalizeCollection(normalizedPaged.items);

    return {
      items,
      totalCount: normalizedPaged.totalCount || items.length,
      pageNumber: normalizedPaged.pageNumber || pageNumber,
      pageSize: normalizedPaged.pageSize || pageSize,
    };
  },

  async getFilteredPaged(filter: PatientVisitFilterRequest): Promise<PatientVisitsQueryResult> {
    try {
      const raw = await httpClient.get<unknown>(`/api/patient-visits/filtered-paged?${toQueryString(filter)}`);
      const normalizedPaged = normalizePagedResult<unknown>(raw);
      const items = normalizeCollection(normalizedPaged.items);
      return {
        items,
        totalCount: normalizedPaged.totalCount || items.length,
        pageNumber: normalizedPaged.pageNumber || filter.pageNumber,
        pageSize: normalizedPaged.pageSize || filter.pageSize,
      };
    } catch {
      const all = await this.getAll();
      return applyLocalFilter(all, filter);
    }
  },

  async create(payload: PatientVisitUpsertDto): Promise<PatientVisitResponseDto | null> {
    const raw = await httpClient.post<unknown>("/api/patient-visits", payload);
    return normalizeVisit(unwrapData(unwrapApiResponse(raw)));
  },

  async update(id: string, payload: PatientVisitUpsertDto): Promise<PatientVisitResponseDto | null> {
    const raw = await httpClient.put<unknown>(`/api/patient-visits/${id}`, payload);
    return normalizeVisit(unwrapData(unwrapApiResponse(raw)));
  },

  async remove(id: string): Promise<void> {
    await httpClient.delete<unknown>(`/api/patient-visits/${id}`);
  },
};
