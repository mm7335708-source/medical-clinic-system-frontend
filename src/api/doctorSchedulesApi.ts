import type { DoctorScheduleResponseDto, DoctorScheduleUpsertDto } from "../types/doctorSchedule";
import { unwrapApiResponse } from "./apiResponse";
import { httpClient } from "./httpClient";

type UnknownRecord = Record<string, unknown>;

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

export const doctorSchedulesApi = {
  async getAll(): Promise<DoctorScheduleResponseDto[]> {
    const raw = await httpClient.get<unknown>("/api/DoctorSchedules");
    const unwrapped = unwrapApiResponse<unknown>(raw);
    return normalizeSchedulesCollection(unwrapped);
  },

  async getById(id: string): Promise<DoctorScheduleResponseDto> {
    const raw = await httpClient.get<unknown>(`/api/DoctorSchedules/${id}`);
    const normalized = normalizeSchedule(unwrapApiResponse<unknown>(raw));
    if (!normalized) throw new Error("تعذر تحميل بيانات جدول الدوام.");
    return normalized;
  },

  async getByDoctor(doctorId: string): Promise<DoctorScheduleResponseDto[]> {
    const raw = await httpClient.get<unknown>(`/api/DoctorSchedules/by-doctor/${doctorId}`);
    const unwrapped = unwrapApiResponse<unknown>(raw);
    return normalizeSchedulesCollection(unwrapped);
  },

  async getByDoctorAndDay(doctorId: string, dayOfWeek: number): Promise<DoctorScheduleResponseDto | null> {
    const raw = await httpClient.get<unknown>(`/api/DoctorSchedules/by-doctor/${doctorId}/day/${dayOfWeek}`);
    return normalizeSchedule(unwrapApiResponse<unknown>(raw));
  },

  async create(payload: DoctorScheduleUpsertDto): Promise<DoctorScheduleResponseDto | null> {
    const raw = await httpClient.post<unknown>("/api/DoctorSchedules", payload);
    return normalizeSchedule(unwrapApiResponse<unknown>(raw));
  },

  async update(id: string, payload: DoctorScheduleUpsertDto): Promise<DoctorScheduleResponseDto | null> {
    const raw = await httpClient.put<unknown>(`/api/DoctorSchedules/${id}`, payload);
    return normalizeSchedule(unwrapApiResponse<unknown>(raw));
  },

  async remove(id: string): Promise<void> {
    await httpClient.delete<unknown>(`/api/DoctorSchedules/${id}`);
  },
};

