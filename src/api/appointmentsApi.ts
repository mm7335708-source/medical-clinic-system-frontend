import type {
  AppointmentCancelDto,
  AppointmentFilterRequest,
  AppointmentResponseDto,
  AppointmentsQueryResult,
  AppointmentUpdateStatusDto,
  AppointmentUpsertDto,
} from "../types/appointment";
import {
  getStatusMeta,
  normalizeDateOnly,
  normalizeTimeOnly,
  toTimeSpan,
} from "../types/appointment";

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
  if ("item" in value) return value.item as T;
  if ("Item" in value) return value.Item as T;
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
    return normalized || null;
  }
  return null;
}

function normalizeStatus(value: unknown): number | string {
  if (typeof value === "number") return value;
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return 1;
    const asNumber = Number(trimmed);
    if (Number.isFinite(asNumber)) return asNumber;
    return trimmed;
  }
  return 1;
}

function parseBoolean(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") return value.trim().toLowerCase() === "true";
  if (typeof value === "number") return value === 1;
  return false;
}

function normalizeAppointment(value: unknown): AppointmentResponseDto | null {
  if (!isObject(value)) return null;
  const rawId = value.id ?? value.Id;
  if (typeof rawId !== "string" && typeof rawId !== "number") return null;

  const patientVisitId = normalizeNullableGuid(
    value.patientVisitId ??
      value.PatientVisitId ??
      value.visitId ??
      value.VisitId ??
      value.linkedPatientVisitId ??
      value.LinkedPatientVisitId,
  );

  const isLockedByVisit =
    parseBoolean(value.isLockedByVisit ?? value.IsLockedByVisit ?? value.isLocked ?? value.IsLocked) || Boolean(patientVisitId);

  return {
    id: String(rawId),
    doctorId: normalizeGuid(value.doctorId ?? value.DoctorId),
    doctorName: String(value.doctorName ?? value.DoctorName ?? ""),
    patientId: normalizeGuid(value.patientId ?? value.PatientId),
    patientName: String(value.patientName ?? value.PatientName ?? ""),
    clinicId: normalizeGuid(value.clinicId ?? value.ClinicId),
    clinicName: String(value.clinicName ?? value.ClinicName ?? ""),
    appointmentDate: normalizeDateOnly(String(value.appointmentDate ?? value.AppointmentDate ?? "")),
    startTime: normalizeTimeOnly(String(value.startTime ?? value.StartTime ?? "")),
    status: normalizeStatus(value.status ?? value.Status),
    notes: String(value.notes ?? value.Notes ?? ""),
    cancellationReason: String(value.cancellationReason ?? value.CancellationReason ?? ""),
    patientVisitId,
    isLockedByVisit,
  };
}

function normalizeCollection(value: unknown): AppointmentResponseDto[] {
  const source = Array.isArray(value)
    ? value
    : isObject(value) && Array.isArray(value.items)
      ? value.items
      : isObject(value) && Array.isArray(value.Items)
        ? value.Items
        : [];
  return source.map(normalizeAppointment).filter((item): item is AppointmentResponseDto => item !== null);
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
    const message = isObject(data) ? String(data.message ?? data.Message ?? "") || `HTTP ${response.status}` : `HTTP ${response.status}`;
    throw new Error(message);
  }

  return data;
}

function toQueryString(filter: AppointmentFilterRequest): string {
  const params = new URLSearchParams();
  if (filter.doctorId?.trim()) params.set("DoctorId", filter.doctorId.trim());
  if (filter.patientId?.trim()) params.set("PatientId", filter.patientId.trim());
  if (filter.clinicId?.trim()) params.set("ClinicId", filter.clinicId.trim());
  if (filter.status?.trim()) params.set("Status", filter.status.trim());
  if (filter.appointmentDate?.trim()) params.set("AppointmentDate", filter.appointmentDate.trim());
  if (filter.search?.trim()) params.set("Search", filter.search.trim());
  params.set("PageNumber", String(filter.pageNumber));
  params.set("PageSize", String(filter.pageSize));
  return params.toString();
}

function applyLocalFilter(source: AppointmentResponseDto[], filter: AppointmentFilterRequest): AppointmentsQueryResult {
  const normalizedSearch = filter.search?.trim().toLowerCase() ?? "";
  const normalizedStatus = filter.status?.trim() ?? "";
  const normalizedDate = normalizeDateOnly(filter.appointmentDate);

  const filtered = source.filter((item) => {
    if (filter.doctorId && item.doctorId !== filter.doctorId) return false;
    if (filter.patientId && item.patientId !== filter.patientId) return false;
    if (filter.clinicId && item.clinicId !== filter.clinicId) return false;
    if (normalizedStatus && String(getStatusMeta(item.status).value) !== normalizedStatus && String(item.status) !== normalizedStatus) return false;
    if (normalizedDate && item.appointmentDate !== normalizedDate) return false;
    if (
      normalizedSearch &&
      !item.patientName.toLowerCase().includes(normalizedSearch) &&
      !item.doctorName.toLowerCase().includes(normalizedSearch) &&
      !item.clinicName.toLowerCase().includes(normalizedSearch)
    ) {
      return false;
    }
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

function normalizeSlots(value: unknown): string[] {
  const source = Array.isArray(value)
    ? value
    : isObject(value) && Array.isArray(value.items)
      ? value.items
      : isObject(value) && Array.isArray(value.Items)
        ? value.Items
        : [];

  const set = new Set<string>();
  source.forEach((item) => {
    if (typeof item === "string") {
      const normalized = normalizeTimeOnly(item);
      if (normalized) set.add(normalized);
      return;
    }
    if (isObject(item)) {
      const normalized = normalizeTimeOnly(String(item.startTime ?? item.StartTime ?? item.time ?? item.Time ?? ""));
      if (normalized) set.add(normalized);
    }
  });
  return [...set].sort((first, second) => (first > second ? 1 : -1));
}

export const appointmentsApi = {
  async getAll(): Promise<AppointmentResponseDto[]> {
    const raw = await request("/api/Appointments");
    return normalizeCollection(unwrapData(raw));
  },

  async getById(id: string): Promise<AppointmentResponseDto> {
    const raw = await request(`/api/Appointments/${id}`);
    const normalized = normalizeAppointment(unwrapData(raw));
    if (!normalized) throw new Error("تعذر تحميل تفاصيل الموعد.");
    return normalized;
  },

  async getByDate(dateOnly: string): Promise<AppointmentResponseDto[]> {
    const params = new URLSearchParams({ appointmentDate: normalizeDateOnly(dateOnly) });
    const raw = await request(`/api/Appointments/by-date?${params.toString()}`);
    return normalizeCollection(unwrapData(raw));
  },

  async getByStatus(status: string): Promise<AppointmentResponseDto[]> {
    const params = new URLSearchParams({ status: status.trim() });
    const raw = await request(`/api/Appointments/by-status?${params.toString()}`);
    return normalizeCollection(unwrapData(raw));
  },

  async getByDoctor(doctorId: string): Promise<AppointmentResponseDto[]> {
    const raw = await request(`/api/Appointments/by-doctor/${doctorId}`);
    return normalizeCollection(unwrapData(raw));
  },

  async getPaged(pageNumber: number, pageSize: number): Promise<AppointmentsQueryResult> {
    const params = new URLSearchParams({
      PageNumber: String(pageNumber),
      PageSize: String(pageSize),
    });
    const raw = await request(`/api/Appointments/paged?${params.toString()}`);
    const unwrapped = unwrapData(raw);
    const items = normalizeCollection(unwrapped);
    const totalCount = isObject(unwrapped)
      ? toNumber(unwrapped.totalCount ?? unwrapped.TotalCount ?? unwrapped.count ?? unwrapped.Count)
      : 0;
    return { items, totalCount: totalCount || items.length, pageNumber, pageSize };
  },

  async getFilteredPaged(filter: AppointmentFilterRequest): Promise<AppointmentsQueryResult> {
    try {
      const raw = await request(`/api/Appointments/filtered-paged?${toQueryString(filter)}`);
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

  async getAvailableSlots(doctorId: string, appointmentDate: string): Promise<string[]> {
    const normalizedDate = normalizeDateOnly(appointmentDate);
    const params = new URLSearchParams({ DoctorId: doctorId.trim(), AppointmentDate: normalizedDate });
    const raw = await request(`/api/Appointments/available-slots?${params.toString()}`);
    return normalizeSlots(unwrapData(raw));
  },

  async create(payload: AppointmentUpsertDto): Promise<AppointmentResponseDto | null> {
    const body = {
      ...payload,
      appointmentDate: normalizeDateOnly(payload.appointmentDate),
      startTime: toTimeSpan(payload.startTime),
    };
    const raw = await request("/api/Appointments", {
      method: "POST",
      body: JSON.stringify(body),
    });
    return normalizeAppointment(unwrapData(raw));
  },

  async update(id: string, payload: AppointmentUpsertDto): Promise<AppointmentResponseDto | null> {
    const body = {
      ...payload,
      appointmentDate: normalizeDateOnly(payload.appointmentDate),
      startTime: toTimeSpan(payload.startTime),
    };
    const raw = await request(`/api/Appointments/${id}`, {
      method: "PUT",
      body: JSON.stringify(body),
    });
    return normalizeAppointment(unwrapData(raw));
  },

  async cancel(id: string, payload: AppointmentCancelDto): Promise<AppointmentResponseDto | null> {
    const raw = await request(`/api/Appointments/${id}/cancel`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
    return normalizeAppointment(unwrapData(raw));
  },

  async updateStatus(id: string, payload: AppointmentUpdateStatusDto): Promise<AppointmentResponseDto | null> {
    const raw = await request(`/api/Appointments/${id}/status`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
    return normalizeAppointment(unwrapData(raw));
  },

  async remove(id: string): Promise<void> {
    await request(`/api/Appointments/${id}`, { method: "DELETE" });
  },
};
