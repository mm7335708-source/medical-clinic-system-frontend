import type {
  PatientFilterRequest,
  PatientResponseDto,
  PatientsQueryResult,
  PatientUpsertDto,
} from "../types/patient";
import { normalizeDateOnly } from "../types/patient";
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

function normalizePatient(value: unknown): PatientResponseDto | null {
  if (!isObject(value)) return null;
  const rawId = value.id ?? value.Id;
  if (typeof rawId !== "string" && typeof rawId !== "number") return null;

  return {
    id: String(rawId),
    fullName: String(value.fullName ?? value.FullName ?? ""),
    phoneNumber: String(value.phoneNumber ?? value.PhoneNumber ?? ""),
    gender: toNumber(value.gender ?? value.Gender),
    dateOfBirth: normalizeDateOnly(String(value.dateOfBirth ?? value.DateOfBirth ?? "")),
    address: String(value.address ?? value.Address ?? ""),
  };
}

function normalizeCollection(value: unknown): PatientResponseDto[] {
  const source = Array.isArray(value)
    ? value
    : isObject(value) && Array.isArray(value.items)
      ? value.items
      : isObject(value) && Array.isArray(value.Items)
        ? value.Items
        : [];

  return source.map(normalizePatient).filter((item): item is PatientResponseDto => item !== null);
}

function toQueryString(filter: PatientFilterRequest): string {
  const params = new URLSearchParams();
  if (filter.name?.trim()) params.set("Name", filter.name.trim());
  if (filter.phone?.trim()) params.set("Phone", filter.phone.trim());
  params.set("PageNumber", String(filter.pageNumber));
  params.set("PageSize", String(filter.pageSize));
  return params.toString();
}

function applyLocalFilter(source: PatientResponseDto[], filter: PatientFilterRequest): PatientsQueryResult {
  const normalizedName = filter.name?.trim().toLowerCase() ?? "";
  const normalizedPhone = filter.phone?.trim().toLowerCase() ?? "";

  const filtered = source.filter((item) => {
    if (normalizedName && !item.fullName.toLowerCase().includes(normalizedName)) return false;
    if (normalizedPhone && !item.phoneNumber.toLowerCase().includes(normalizedPhone)) return false;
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

export const patientsApi = {
  async getAll(): Promise<PatientResponseDto[]> {
    const raw = await httpClient.get<unknown>("/api/Patients");
    const unwrapped = unwrapApiResponse<unknown>(raw);
    return normalizeCollection(unwrapped);
  },

  async getById(id: string): Promise<PatientResponseDto> {
    const raw = await httpClient.get<unknown>(`/api/Patients/${id}`);
    const normalized = normalizePatient(unwrapApiResponse<unknown>(raw));
    if (!normalized) throw new Error("تعذر تحميل بيانات المريض.");
    return normalized;
  },

  async getByPhone(phoneNumber: string): Promise<PatientResponseDto> {
    const raw = await httpClient.get<unknown>(`/api/Patients/by-phone/${encodeURIComponent(phoneNumber)}`);
    const normalized = normalizePatient(unwrapApiResponse<unknown>(raw));
    if (!normalized) throw new Error("تعذر تحميل بيانات المريض عبر رقم الهاتف.");
    return normalized;
  },

  async search(name?: string, phone?: string): Promise<PatientResponseDto[]> {
    const params = new URLSearchParams();
    if (name?.trim()) params.set("name", name.trim());
    if (phone?.trim()) params.set("phone", phone.trim());
    const query = params.toString();
    const raw = await httpClient.get<unknown>(`/api/Patients/search${query ? `?${query}` : ""}`);
    const unwrapped = unwrapApiResponse<unknown>(raw);
    return normalizeCollection(unwrapped);
  },

  async getPaged(pageNumber: number, pageSize: number): Promise<PatientsQueryResult> {
    const params = new URLSearchParams({
      PageNumber: String(pageNumber),
      PageSize: String(pageSize),
    });
    const raw = await httpClient.get<unknown>(`/api/Patients/paged?${params.toString()}`);
    const result = normalizePagedResult<PatientResponseDto>(raw);
    
    // Normalize individual patient items in the paged result
    const normalizedItems = result.items
      .map(normalizePatient)
      .filter((item): item is PatientResponseDto => item !== null);

    return {
      items: normalizedItems,
      totalCount: result.totalCount,
      pageNumber: result.pageNumber,
      pageSize: result.pageSize,
    };
  },

  async getFilteredPaged(filter: PatientFilterRequest): Promise<PatientsQueryResult> {
    try {
      const raw = await httpClient.get<unknown>(`/api/Patients/filtered-paged?${toQueryString(filter)}`);
      const result = normalizePagedResult<PatientResponseDto>(raw);
      
      // Normalize individual patient items in the paged result
      const normalizedItems = result.items
        .map(normalizePatient)
        .filter((item): item is PatientResponseDto => item !== null);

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

  async create(payload: PatientUpsertDto): Promise<PatientResponseDto | null> {
    const raw = await httpClient.post<unknown>("/api/Patients", payload);
    return normalizePatient(unwrapApiResponse<unknown>(raw));
  },

  async update(id: string, payload: PatientUpsertDto): Promise<PatientResponseDto | null> {
    const raw = await httpClient.put<unknown>(`/api/Patients/${id}`, payload);
    return normalizePatient(unwrapApiResponse<unknown>(raw));
  },

  async remove(id: string): Promise<void> {
    await httpClient.delete<unknown>(`/api/Patients/${id}`);
  },
};
