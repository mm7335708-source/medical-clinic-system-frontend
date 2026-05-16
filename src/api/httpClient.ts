type UnknownRecord = Record<string, unknown>;

const AUTH_SESSION_STORAGE_KEY = "madar.auth.session";

function isObject(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null;
}

function getApiBaseUrl(): string {
  if (import.meta.env.DEV) return "";
  const fromEnv = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim();
  if (!fromEnv) return "";
  return fromEnv.replace(/\/+$/, "");
}

function getAccessToken(): string {
  if (typeof window === "undefined") return "";
  try {
    const raw = window.localStorage.getItem(AUTH_SESSION_STORAGE_KEY);
    if (!raw) return "";
    const parsed = JSON.parse(raw) as unknown;
    if (!isObject(parsed)) return "";
    return typeof parsed.accessToken === "string" ? parsed.accessToken.trim() : "";
  } catch {
    return "";
  }
}

async function parseBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function extractErrorMessage(payload: unknown, status: number): string {
  if (isObject(payload)) {
    const candidates = [payload.message, payload.Message, payload.error, payload.Error];
    for (const candidate of candidates) {
      if (typeof candidate === "string" && candidate.trim()) return candidate.trim();
    }
  }
  return `HTTP ${status}`;
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const token = getAccessToken();
  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  const payload = await parseBody(response);
  if (!response.ok) {
    throw new Error(extractErrorMessage(payload, response.status));
  }
  return payload as T;
}

export const httpClient = {
  get<T>(path: string): Promise<T> {
    return request<T>("GET", path);
  },
  post<T>(path: string, body?: unknown): Promise<T> {
    return request<T>("POST", path, body);
  },
  put<T>(path: string, body?: unknown): Promise<T> {
    return request<T>("PUT", path, body);
  },
  delete<T>(path: string): Promise<T> {
    return request<T>("DELETE", path);
  },
};

