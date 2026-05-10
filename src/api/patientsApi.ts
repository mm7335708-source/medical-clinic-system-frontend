import type {
  PatientFilterRequest,
  PatientResponseDto,
  PatientsQueryResult,
  PatientUpsertDto,
} from "../types/patient";
import { normalizeDateOnly } from "../types/patient";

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
    const raw = await request("/api/Patients");
    return normalizeCollection(unwrapData(raw));
  },

  async getById(id: string): Promise<PatientResponseDto> {
    const raw = await request(`/api/Patients/${id}`);
    const normalized = normalizePatient(unwrapData(raw));
    if (!normalized) throw new Error("تعذر تحميل بيانات المريض.");
    return normalized;
  },

  async getByPhone(phoneNumber: string): Promise<PatientResponseDto> {
    const raw = await request(`/api/Patients/by-phone/${encodeURIComponent(phoneNumber)}`);
    const normalized = normalizePatient(unwrapData(raw));
    if (!normalized) throw new Error("تعذر تحميل بيانات المريض عبر رقم الهاتف.");
    return normalized;
  },

  async search(name?: string, phone?: string): Promise<PatientResponseDto[]> {
    const params = new URLSearchParams();
    if (name?.trim()) params.set("name", name.trim());
    if (phone?.trim()) params.set("phone", phone.trim());
    const query = params.toString();
    const raw = await request(`/api/Patients/search${query ? `?${query}` : ""}`);
    return normalizeCollection(unwrapData(raw));
  },

  async getPaged(pageNumber: number, pageSize: number): Promise<PatientsQueryResult> {
    const params = new URLSearchParams({
      PageNumber: String(pageNumber),
      PageSize: String(pageSize),
    });
    const raw = await request(`/api/Patients/paged?${params.toString()}`);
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

  async getFilteredPaged(filter: PatientFilterRequest): Promise<PatientsQueryResult> {
    try {
      const raw = await request(`/api/Patients/filtered-paged?${toQueryString(filter)}`);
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

  async create(payload: PatientUpsertDto): Promise<PatientResponseDto | null> {
    const raw = await request("/api/Patients", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return normalizePatient(unwrapData(raw));
  },

  async update(id: string, payload: PatientUpsertDto): Promise<PatientResponseDto | null> {
    const raw = await request(`/api/Patients/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
    return normalizePatient(unwrapData(raw));
  },

  async remove(id: string): Promise<void> {
    await request(`/api/Patients/${id}`, { method: "DELETE" });
  },
};
