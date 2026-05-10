import type {
  PatientVisitFilterRequest,
  PatientVisitResponseDto,
  PatientVisitsQueryResult,
  PatientVisitUpsertDto,
} from "../types/patientVisit";
import { normalizeDateOnly, toBackendDateEnd, toBackendDateStart } from "../types/patientVisit";

type UnknownRecord = Record<string, unknown>;

function getApiBaseUrl() {
  if (import.meta.env.DEV) return "";
  const fromEnv = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();
  if (fromEnv) return fromEnv.replace(/\/+$/, "");
  return "";
}

function isObject(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null;
}

function toNumber(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}

async function parseJsonSafe(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function unwrapData<T = unknown>(value: unknown): T | unknown {
  if (!isObject(value)) return value;
  if ("data" in value) return value.data as T;
  if ("Data" in value) return value.Data as T;
  return value;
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

async function request(path: string, init?: RequestInit): Promise<unknown> {
  const baseUrl = getApiBaseUrl();
  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  const data = await parseJsonSafe(response);
  if (!response.ok) {
    const message = isObject(data)
      ? String(data.message ?? data.Message ?? "") || `HTTP ${response.status}`
      : `HTTP ${response.status}`;
    throw new Error(message);
  }
  return data;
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
    const raw = await request("/api/patient-visits");
    return normalizeCollection(unwrapData(raw));
  },

  async getById(id: string): Promise<PatientVisitResponseDto> {
    const raw = await request(`/api/patient-visits/${id}`);
    const normalized = normalizeVisit(unwrapData(raw));
    if (!normalized) throw new Error("تعذر تحميل تفاصيل الزيارة.");
    return normalized;
  },

  async getByPatientId(patientId: string): Promise<PatientVisitResponseDto[]> {
    const raw = await request(`/api/patient-visits/by-patient/${patientId}`);
    return normalizeCollection(unwrapData(raw));
  },

  async getByDoctorId(doctorId: string): Promise<PatientVisitResponseDto[]> {
    const raw = await request(`/api/patient-visits/by-doctor/${doctorId}`);
    return normalizeCollection(unwrapData(raw));
  },

  async getByClinicId(clinicId: string): Promise<PatientVisitResponseDto[]> {
    const raw = await request(`/api/patient-visits/by-clinic/${clinicId}`);
    return normalizeCollection(unwrapData(raw));
  },

  async getByDateRange(fromDate: string, toDate: string): Promise<PatientVisitResponseDto[]> {
    const params = new URLSearchParams({
      fromDate: toBackendDateStart(fromDate),
      toDate: toBackendDateEnd(toDate),
    });
    const raw = await request(`/api/patient-visits/by-date?${params.toString()}`);
    return normalizeCollection(unwrapData(raw));
  },

  async getPaged(pageNumber: number, pageSize: number): Promise<PatientVisitsQueryResult> {
    const params = new URLSearchParams({
      PageNumber: String(pageNumber),
      PageSize: String(pageSize),
    });
    const raw = await request(`/api/patient-visits/paged?${params.toString()}`);
    const unwrapped = unwrapData(raw);
    const items = normalizeCollection(unwrapped);
    const totalCount = isObject(unwrapped)
      ? toNumber(unwrapped.totalCount ?? unwrapped.TotalCount ?? unwrapped.count ?? unwrapped.Count)
      : 0;

    return {
      items,
      totalCount: totalCount || items.length,
      pageNumber,
      pageSize,
    };
  },

  async getFilteredPaged(filter: PatientVisitFilterRequest): Promise<PatientVisitsQueryResult> {
    try {
      const raw = await request(`/api/patient-visits/filtered-paged?${toQueryString(filter)}`);
      const unwrapped = unwrapData(raw);
      const items = normalizeCollection(unwrapped);
      const totalCount = isObject(unwrapped)
        ? toNumber(unwrapped.totalCount ?? unwrapped.TotalCount ?? unwrapped.count ?? unwrapped.Count)
        : 0;
      return {
        items,
        totalCount: totalCount || items.length,
        pageNumber: filter.pageNumber,
        pageSize: filter.pageSize,
      };
    } catch {
      const all = await this.getAll();
      return applyLocalFilter(all, filter);
    }
  },

  async create(payload: PatientVisitUpsertDto): Promise<PatientVisitResponseDto | null> {
    const raw = await request("/api/patient-visits", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return normalizeVisit(unwrapData(raw));
  },

  async update(id: string, payload: PatientVisitUpsertDto): Promise<PatientVisitResponseDto | null> {
    const raw = await request(`/api/patient-visits/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
    return normalizeVisit(unwrapData(raw));
  },

  async remove(id: string): Promise<void> {
    await request(`/api/patient-visits/${id}`, { method: "DELETE" });
  },
};
