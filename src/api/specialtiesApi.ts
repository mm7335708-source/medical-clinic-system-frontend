import type { SpecialtyResponseDto, SpecialtyUpsertDto } from "../types/specialty";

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

export const specialtiesApi = {
  async getAll(): Promise<SpecialtyResponseDto[]> {
    const raw = await request("/api/Specialties");
    const unwrapped = unwrapData(raw);
    if (Array.isArray(unwrapped)) return normalizeCollection(unwrapped);
    if (isObject(unwrapped) && Array.isArray(unwrapped.items)) return normalizeCollection(unwrapped.items);
    if (isObject(unwrapped) && Array.isArray(unwrapped.Items)) return normalizeCollection(unwrapped.Items);
    return [];
  },

  async getById(id: string): Promise<SpecialtyResponseDto> {
    const raw = await request(`/api/Specialties/${id}`);
    const normalized = normalizeSpecialty(unwrapData(raw));
    if (!normalized) throw new Error("فشل جلب بيانات الاختصاص.");
    return normalized;
  },

  async create(payload: SpecialtyUpsertDto): Promise<SpecialtyResponseDto | null> {
    const raw = await request("/api/Specialties", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return normalizeSpecialty(unwrapData(raw));
  },

  async update(id: string, payload: SpecialtyUpsertDto): Promise<SpecialtyResponseDto | null> {
    const raw = await request(`/api/Specialties/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
    return normalizeSpecialty(unwrapData(raw));
  },

  async remove(id: string): Promise<void> {
    await request(`/api/Specialties/${id}`, { method: "DELETE" });
  },
};
