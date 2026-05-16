import type {
  DoctorFilterRequest,
  DoctorResponseDto,
  DoctorsQueryResult,
  DoctorUpsertDto,
} from "../types/doctor";
import { unwrapApiResponse } from "./apiResponse";
import { httpClient } from "./httpClient";
import { normalizePagedResult } from "./paged";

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

function normalizeDoctor(value: unknown): DoctorResponseDto | null {
  if (!isObject(value)) return null;
  const rawId = value.id ?? value.Id;
  if (typeof rawId !== "string" && typeof rawId !== "number") return null;

  return {
    id: String(rawId),
    fullName: String(value.fullName ?? value.FullName ?? ""),
    phoneNumber: String(value.phoneNumber ?? value.PhoneNumber ?? ""),
    experienceYears: toNumber(value.experienceYears ?? value.ExperienceYears),
    clinicId: String(value.clinicId ?? value.ClinicId ?? ""),
    clinicName: String(value.clinicName ?? value.ClinicName ?? ""),
    specialtyId: String(value.specialtyId ?? value.SpecialtyId ?? ""),
    specialtyName: String(value.specialtyName ?? value.SpecialtyName ?? ""),
  };
}

function normalizeDoctorsCollection(value: unknown): DoctorResponseDto[] {
  const source = Array.isArray(value)
    ? value
    : isObject(value) && Array.isArray(value.items)
      ? value.items
      : isObject(value) && Array.isArray(value.Items)
        ? value.Items
        : [];

  return source.map(normalizeDoctor).filter((item): item is DoctorResponseDto => item !== null);
}

function toQueryString(filter: DoctorFilterRequest): string {
  const params = new URLSearchParams();
  if (filter.name?.trim()) params.set("Name", filter.name.trim());
  if (filter.clinicId?.trim()) params.set("ClinicId", filter.clinicId.trim());
  if (filter.specialtyId?.trim()) params.set("SpecialtyId", filter.specialtyId.trim());
  params.set("PageNumber", String(filter.pageNumber));
  params.set("PageSize", String(filter.pageSize));
  return params.toString();
}

function applyLocalFilter(source: DoctorResponseDto[], filter: DoctorFilterRequest): DoctorsQueryResult {
  const normalizedName = filter.name?.trim().toLowerCase() ?? "";

  const filtered = source.filter((doctor) => {
    if (filter.clinicId && doctor.clinicId !== filter.clinicId) return false;
    if (filter.specialtyId && doctor.specialtyId !== filter.specialtyId) return false;
    if (normalizedName && !doctor.fullName.toLowerCase().includes(normalizedName)) return false;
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

export const doctorsApi = {
  async getAll(): Promise<DoctorResponseDto[]> {
    const raw = await httpClient.get<unknown>("/api/Doctors");
    const unwrapped = unwrapApiResponse<unknown>(raw);
    return normalizeDoctorsCollection(unwrapped);
  },

  async getById(id: string): Promise<DoctorResponseDto> {
    const raw = await httpClient.get<unknown>(`/api/Doctors/${id}`);
    const normalized = normalizeDoctor(unwrapApiResponse<unknown>(raw));
    if (!normalized) throw new Error("فشل جلب بيانات الطبيب.");
    return normalized;
  },

  async getFilteredPaged(filter: DoctorFilterRequest): Promise<DoctorsQueryResult> {
    try {
      const query = toQueryString(filter);
      const raw = await httpClient.get<unknown>(`/api/Doctors/filtered-paged?${query}`);
      const result = normalizePagedResult<DoctorResponseDto>(raw);
      
      // Normalize individual doctor items in the paged result
      const normalizedItems = result.items
        .map(normalizeDoctor)
        .filter((item): item is DoctorResponseDto => item !== null);

      return {
        items: normalizedItems,
        totalCount: result.totalCount,
        pageNumber: result.pageNumber,
        pageSize: result.pageSize,
      };
    } catch {
      // Fallback: fetch all and apply local filter
      const all = await this.getAll();
      return applyLocalFilter(all, filter);
    }
  },

  async getByClinic(clinicId: string): Promise<DoctorResponseDto[]> {
    const raw = await httpClient.get<unknown>(`/api/Doctors/by-clinic/${clinicId}`);
    const unwrapped = unwrapApiResponse<unknown>(raw);
    return normalizeDoctorsCollection(unwrapped);
  },

  async getBySpecialty(specialtyId: string): Promise<DoctorResponseDto[]> {
    const raw = await httpClient.get<unknown>(`/api/Doctors/by-specialty/${specialtyId}`);
    const unwrapped = unwrapApiResponse<unknown>(raw);
    return normalizeDoctorsCollection(unwrapped);
  },

  async create(payload: DoctorUpsertDto): Promise<DoctorResponseDto | null> {
    const raw = await httpClient.post<unknown>("/api/Doctors", payload);
    return normalizeDoctor(unwrapApiResponse<unknown>(raw));
  },

  async update(id: string, payload: DoctorUpsertDto): Promise<DoctorResponseDto | null> {
    const raw = await httpClient.put<unknown>(`/api/Doctors/${id}`, payload);
    return normalizeDoctor(unwrapApiResponse<unknown>(raw));
  },

  async remove(id: string): Promise<void> {
    await httpClient.delete<unknown>(`/api/Doctors/${id}`);
  },
};
