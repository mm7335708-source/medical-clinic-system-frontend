import type { ClinicResponseDto, ClinicUpsertDto } from "../types/clinic";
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

function normalizeClinic(value: unknown): ClinicResponseDto | null {
  if (!isObject(value)) return null;
  const rawId = value.id ?? value.Id;
  if (typeof rawId === "string" || typeof rawId === "number") {
    const id = String(rawId);
    return {
      id,
      clinicName: String(value.clinicName ?? value.ClinicName ?? ""),
      address: String(value.address ?? value.Address ?? ""),
      city: String(value.city ?? value.City ?? ""),
      phoneNumber: String(value.phoneNumber ?? value.PhoneNumber ?? ""),
      latitude: toNumber(value.latitude ?? value.Latitude),
      longitude: toNumber(value.longitude ?? value.Longitude),
    };
  }
  return null;
}

export const clinicsApi = {
  async getAll(): Promise<ClinicResponseDto[]> {
    const raw = await httpClient.get<unknown>("/api/Clinics");
    const unwrapped = unwrapApiResponse<unknown>(raw);
    const source = Array.isArray(unwrapped) ? unwrapped : [];
    return source.map(normalizeClinic).filter((item): item is ClinicResponseDto => item !== null);
  },

  async getById(id: string): Promise<ClinicResponseDto> {
    const raw = await httpClient.get<unknown>(`/api/Clinics/${id}`);
    const clinic = normalizeClinic(unwrapApiResponse<unknown>(raw));
    if (!clinic) throw new Error("فشل جلب بيانات العيادة.");
    return clinic;
  },

  async create(payload: ClinicUpsertDto): Promise<ClinicResponseDto | null> {
    const raw = await httpClient.post<unknown>("/api/Clinics", payload);
    return normalizeClinic(unwrapApiResponse<unknown>(raw));
  },

  async update(id: string, payload: ClinicUpsertDto): Promise<ClinicResponseDto | null> {
    const raw = await httpClient.put<unknown>(`/api/Clinics/${id}`, payload);
    return normalizeClinic(unwrapApiResponse<unknown>(raw));
  },

  async remove(id: string): Promise<void> {
    await httpClient.delete<unknown>(`/api/Clinics/${id}`);
  },
};
