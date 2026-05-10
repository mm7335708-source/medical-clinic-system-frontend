import type { LoginRequestDto, LoginResponseDto } from "../types/auth";

export type AuthUser = {
  fullName: string;
  userName: string;
  email: string;
  roleName: string;
};

export type AuthSession = {
  accessToken: string;
  refreshToken: string;
  expiresAt?: string;
  user: AuthUser;
  rememberMe: boolean;
};

const STORAGE_KEY = "madar.auth.session";

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function toStringValue(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function normalizeUser(value: unknown): AuthUser {
  const fallback: AuthUser = {
    fullName: "مستخدم النظام",
    userName: "clinic.user",
    email: "user@clinic.local",
    roleName: "Clinic Staff",
  };
  if (!isObject(value)) return fallback;
  return {
    fullName: toStringValue(value.fullName) || fallback.fullName,
    userName: toStringValue(value.userName) || fallback.userName,
    email: toStringValue(value.email) || fallback.email,
    roleName: toStringValue(value.roleName) || fallback.roleName,
  };
}

function normalizeSession(value: unknown): AuthSession | null {
  if (!isObject(value)) return null;
  const accessToken = toStringValue(value.accessToken);
  const refreshToken = toStringValue(value.refreshToken);
  if (!accessToken) return null;
  return {
    accessToken,
    refreshToken,
    expiresAt: toStringValue(value.expiresAt) || undefined,
    user: normalizeUser(value.user),
    rememberMe: Boolean(value.rememberMe),
  };
}

export function loadAuthSession(): AuthSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return normalizeSession(JSON.parse(raw) as unknown);
  } catch {
    return null;
  }
}

export function saveAuthSession(session: AuthSession): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
}

export function clearAuthSession(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(STORAGE_KEY);
}

export function buildSessionFromLogin(
  loginPayload: LoginRequestDto,
  loginResult: LoginResponseDto,
  rememberMe: boolean,
  user?: Partial<AuthUser> | null,
): AuthSession {
  const userNameOrEmail = loginPayload.UserNameOrEmail.trim();
  const defaultUser: AuthUser = {
    fullName: user?.fullName?.trim() || "مستخدم النظام",
    userName: user?.userName?.trim() || (userNameOrEmail.includes("@") ? userNameOrEmail.split("@")[0] : userNameOrEmail) || "clinic.user",
    email: user?.email?.trim() || (userNameOrEmail.includes("@") ? userNameOrEmail : "user@clinic.local"),
    roleName: user?.roleName?.trim() || "Clinic Staff",
  };

  return {
    accessToken: loginResult.AccessToken,
    refreshToken: loginResult.RefreshToken,
    expiresAt: loginResult.ExpiresAt,
    rememberMe,
    user: defaultUser,
  };
}

