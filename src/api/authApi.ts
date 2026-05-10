import type { LoginRequestDto, LoginResponseDto, LogoutRequestDto, RefreshTokenRequestDto } from "../types/auth";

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
  return value;
}

function normalizeLoginResponse(value: unknown): LoginResponseDto {
  if (!isObject(value)) {
    return { AccessToken: "", RefreshToken: "" };
  }
  return {
    AccessToken: String(value.AccessToken ?? value.accessToken ?? ""),
    RefreshToken: String(value.RefreshToken ?? value.refreshToken ?? ""),
    ExpiresAt: String(value.ExpiresAt ?? value.expiresAt ?? ""),
  };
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
    const message = isObject(data) ? String(data.message ?? data.Message ?? "") || `HTTP ${response.status}` : `HTTP ${response.status}`;
    throw new Error(message);
  }

  return data;
}

export const authApi = {
  async login(payload: LoginRequestDto): Promise<LoginResponseDto> {
    const raw = await request("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return normalizeLoginResponse(unwrapData(raw));
  },

  async refresh(payload: RefreshTokenRequestDto): Promise<LoginResponseDto> {
    const raw = await request("/api/auth/refresh", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return normalizeLoginResponse(unwrapData(raw));
  },

  async logout(payload: LogoutRequestDto): Promise<void> {
    await request("/api/auth/logout", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
};
