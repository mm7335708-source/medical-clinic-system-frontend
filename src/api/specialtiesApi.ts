import type { SpecialtyResponseDto, SpecialtyUpsertDto } from "../types/specialty";
import { unwrapApiResponse } from "./apiResponse";
import { httpClient } from "./httpClient";

type UnknownRecord = Record<string, unknown>;

function isObject(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null;
}

function normalizeSpecialty(value: unknown): SpecialtyResponseDto | null {
  if (!isObject(value)) return null;
  const rawId = value.id ?? value.Id;
  if (typeof rawId !== "string" && typeof rawId !== "number") return null;

  return {
    id: String(rawId),
    name: String(value.name ?? value.Name ?? ""),
    description: String(value.description ?? value.Description ?? ""),
  };
}

function normalizeCollection(value: unknown): SpecialtyResponseDto[] {
  const source = Array.isArray(value) ? value : [];
  return source.map(normalizeSpecialty).filter((item): item is SpecialtyResponseDto => item !== null);
}

export const specialtiesApi = {
  async getAll(): Promise<SpecialtyResponseDto[]> {
    const raw = await httpClient.get<unknown>("/api/Specialties");
    const unwrapped = unwrapApiResponse<unknown>(raw);
    if (Array.isArray(unwrapped)) return normalizeCollection(unwrapped);
    if (isObject(unwrapped) && Array.isArray(unwrapped.items)) return normalizeCollection(unwrapped.items);
    if (isObject(unwrapped) && Array.isArray(unwrapped.Items)) return normalizeCollection(unwrapped.Items);
    return [];
  },

  async getById(id: string): Promise<SpecialtyResponseDto> {
    const raw = await httpClient.get<unknown>(`/api/Specialties/${id}`);
    const normalized = normalizeSpecialty(unwrapApiResponse<unknown>(raw));
    if (!normalized) throw new Error("??? ??? ?????? ????????.");
    return normalized;
  },

  async create(payload: SpecialtyUpsertDto): Promise<SpecialtyResponseDto | null> {
    const raw = await httpClient.post<unknown>("/api/Specialties", payload);
    return normalizeSpecialty(unwrapApiResponse<unknown>(raw));
  },

  async update(id: string, payload: SpecialtyUpsertDto): Promise<SpecialtyResponseDto | null> {
    const raw = await httpClient.put<unknown>(`/api/Specialties/${id}`, payload);
    return normalizeSpecialty(unwrapApiResponse<unknown>(raw));
  },

  async remove(id: string): Promise<void> {
    await httpClient.delete<unknown>(`/api/Specialties/${id}`);
  },
};
