import type { DoctorScheduleResponseDto, DoctorScheduleUpsertDto } from "../types/doctorSchedule";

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
  if ("items" in value) return value.items as T;
  if ("Items" in value) return value.Items as T;
  return value;
}

function normalizeTime(value: unknown): string {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  const match = trimmed.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!match) return trimmed;
  const hours = match[1].padStart(2, "0");
  const seconds = match[3] ?? "00";
  return `${hours}:${match[2]}:${seconds}`;
}

function normalizeSchedule(value: unknown): DoctorScheduleResponseDto | null {
  if (!isObject(value)) return null;
  const rawId = value.id ?? value.Id;
  if (typeof rawId !== "string" && typeof rawId !== "number") return null;

  return {
    id: String(rawId),
    doctorId: String(value.doctorId ?? value.DoctorId ?? ""),
    doctorName: String(value.doctorName ?? value.DoctorName ?? ""),
    dayOfWeek: toNumber(value.dayOfWeek ?? value.DayOfWeek),
    startTime: normalizeTime(value.startTime ?? value.StartTime),
    endTime: normalizeTime(value.endTime ?? value.EndTime),
  };
}

function normalizeSchedulesCollection(value: unknown): DoctorScheduleResponseDto[] {
  const source = Array.isArray(value)
    ? value
    : isObject(value) && Array.isArray(value.items)
      ? value.items
      : isObject(value) && Array.isArray(value.Items)
        ? value.Items
        : [];

  return source
    .map(normalizeSchedule)
    .filter((item): item is DoctorScheduleResponseDto => item !== null);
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
    const msg = isObject(data)
      ? String(data.message ?? data.Message ?? "") || `HTTP ${response.status}`
      : `HTTP ${response.status}`;
    throw new Error(msg);
  }
  return data;
}

export const doctorSchedulesApi = {
  async getAll(): Promise<DoctorScheduleResponseDto[]> {
    const raw = await request("/api/DoctorSchedules");
    return normalizeSchedulesCollection(unwrapData(raw));
  },

  async getById(id: string): Promise<DoctorScheduleResponseDto> {
    const raw = await request(`/api/DoctorSchedules/${id}`);
    const normalized = normalizeSchedule(unwrapData(raw));
    if (!normalized) throw new Error("تعذر تحميل بيانات جدول الدوام.");
    return normalized;
  },

  async getByDoctor(doctorId: string): Promise<DoctorScheduleResponseDto[]> {
    const raw = await request(`/api/DoctorSchedules/by-doctor/${doctorId}`);
    return normalizeSchedulesCollection(unwrapData(raw));
  },

  async getByDoctorAndDay(doctorId: string, dayOfWeek: number): Promise<DoctorScheduleResponseDto | null> {
    const raw = await request(`/api/DoctorSchedules/by-doctor/${doctorId}/day/${dayOfWeek}`);
    return normalizeSchedule(unwrapData(raw));
  },

  async create(payload: DoctorScheduleUpsertDto): Promise<DoctorScheduleResponseDto | null> {
    const raw = await request("/api/DoctorSchedules", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return normalizeSchedule(unwrapData(raw));
  },

  async update(id: string, payload: DoctorScheduleUpsertDto): Promise<DoctorScheduleResponseDto | null> {
    const raw = await request(`/api/DoctorSchedules/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
    return normalizeSchedule(unwrapData(raw));
  },

  async remove(id: string): Promise<void> {
    await request(`/api/DoctorSchedules/${id}`, { method: "DELETE" });
  },
};

