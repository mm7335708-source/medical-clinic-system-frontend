import type { ClinicResponseDto, ClinicUpsertDto } from "../types/clinic";

type UnknownRecord = Record<string, unknown>;

function getApiBaseUrl() {
  if (import.meta.env.DEV) return "";
  const fromEnv = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();
  if (fromEnv) return fromEnv.replace(/\/+$/, "");
  return "";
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

function unwrapData<T = unknown>(value: unknown): T | unknown {
  if (!isObject(value)) return value;
  if ("data" in value) return value.data as T;
  if ("Data" in value) return value.Data as T;
  if ("items" in value) return value.items as T;
  if ("Items" in value) return value.Items as T;
  return value;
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

export const clinicsApi = {
  async getAll(): Promise<ClinicResponseDto[]> {
    const raw = await request("/api/Clinics");
    const unwrapped = unwrapData(raw);
    const source = Array.isArray(unwrapped) ? unwrapped : [];
    return source.map(normalizeClinic).filter((item): item is ClinicResponseDto => item !== null);
  },

  async getById(id: string): Promise<ClinicResponseDto> {
    const raw = await request(`/api/Clinics/${id}`);
    const clinic = normalizeClinic(unwrapData(raw));
    if (!clinic) throw new Error("فشل جلب بيانات العيادة.");
    return clinic;
  },

  async create(payload: ClinicUpsertDto): Promise<ClinicResponseDto | null> {
    const raw = await request("/api/Clinics", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return normalizeClinic(unwrapData(raw));
  },

  async update(id: string, payload: ClinicUpsertDto): Promise<ClinicResponseDto | null> {
    const raw = await request(`/api/Clinics/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
    return normalizeClinic(unwrapData(raw));
  },

  async remove(id: string): Promise<void> {
    await request(`/api/Clinics/${id}`, { method: "DELETE" });
  },
};
