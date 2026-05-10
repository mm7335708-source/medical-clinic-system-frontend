import type {
  DoctorFilterRequest,
  DoctorResponseDto,
  DoctorsQueryResult,
  DoctorUpsertDto,
} from "../types/doctor";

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
    const msg = isObject(data) ? (String(data.message ?? data.Message ?? "") || `HTTP ${response.status}`) : `HTTP ${response.status}`;
    throw new Error(msg);
  }
  return data;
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
    const raw = await request("/api/Doctors");
    return normalizeDoctorsCollection(unwrapData(raw));
  },

  async getById(id: string): Promise<DoctorResponseDto> {
    const raw = await request(`/api/Doctors/${id}`);
    const normalized = normalizeDoctor(unwrapData(raw));
    if (!normalized) throw new Error("فشل جلب بيانات الطبيب.");
    return normalized;
  },

  async getFilteredPaged(filter: DoctorFilterRequest): Promise<DoctorsQueryResult> {
    try {
      const query = toQueryString(filter);
      const raw = await request(`/api/Doctors/filtered-paged?${query}`);
      const unwrapped = unwrapData(raw);
      const items = normalizeDoctorsCollection(unwrapped);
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

  async getByClinic(clinicId: string): Promise<DoctorResponseDto[]> {
    const raw = await request(`/api/Doctors/by-clinic/${clinicId}`);
    return normalizeDoctorsCollection(unwrapData(raw));
  },

  async getBySpecialty(specialtyId: string): Promise<DoctorResponseDto[]> {
    const raw = await request(`/api/Doctors/by-specialty/${specialtyId}`);
    return normalizeDoctorsCollection(unwrapData(raw));
  },

  async create(payload: DoctorUpsertDto): Promise<DoctorResponseDto | null> {
    const raw = await request("/api/Doctors", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return normalizeDoctor(unwrapData(raw));
  },

  async update(id: string, payload: DoctorUpsertDto): Promise<DoctorResponseDto | null> {
    const raw = await request(`/api/Doctors/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
    return normalizeDoctor(unwrapData(raw));
  },

  async remove(id: string): Promise<void> {
    await request(`/api/Doctors/${id}`, { method: "DELETE" });
  },
};
