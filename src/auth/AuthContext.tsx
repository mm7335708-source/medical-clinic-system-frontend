import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { authApi } from "../api/authApi";
import { usersApi } from "../api/usersApi";
import { getRoleDisplayName } from "../types/user";
import type { LoginRequestDto, LoginResponseDto } from "../types/auth";
import { buildSessionFromLogin, clearAuthSession, loadAuthSession, saveAuthSession, type AuthSession } from "./authSession";

type AuthContextValue = {
  session: AuthSession | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  signIn: (payload: LoginRequestDto, rememberMe: boolean) => Promise<{ isDemo: boolean }>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function buildDemoLoginResponse(): LoginResponseDto {
  return {
    AccessToken: `demo-access-${Date.now()}`,
    RefreshToken: `demo-refresh-${Date.now()}`,
    ExpiresAt: new Date(Date.now() + 1000 * 60 * 60 * 8).toISOString(),
  };
}

function isDemoAllowed(): boolean {
  const raw = String(import.meta.env.VITE_AUTH_ALLOW_DEMO ?? "true").trim().toLowerCase();
  return raw !== "false" && raw !== "0";
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    setSession(loadAuthSession());
    setIsLoading(false);
  }, []);

  async function signIn(payload: LoginRequestDto, rememberMe: boolean): Promise<{ isDemo: boolean }> {
    let loginResponse: LoginResponseDto;
    let isDemo = false;
    try {
      loginResponse = await authApi.login(payload);
    } catch (error) {
      if (!isDemoAllowed()) throw error;
      loginResponse = buildDemoLoginResponse();
      isDemo = true;
    }

    let userSummary: { fullName: string; userName: string; email: string; roleName: string } | null = null;
    try {
      const me = await usersApi.getMe();
      userSummary = {
        fullName: me.FullName,
        userName: me.UserName,
        email: me.Email,
        roleName: getRoleDisplayName(me.RoleName),
      };
    } catch {
      userSummary = null;
    }

    const nextSession = buildSessionFromLogin(payload, loginResponse, rememberMe, userSummary);
    setSession(nextSession);
    saveAuthSession(nextSession);
    return { isDemo };
  }

  async function signOut() {
    const refreshToken = session?.refreshToken?.trim();
    if (refreshToken) {
      try {
        await authApi.logout({ RefreshToken: refreshToken });
      } catch {
        // Keep UX reliable even if backend logout endpoint is unavailable.
      }
    }
    setSession(null);
    clearAuthSession();
  }

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      isAuthenticated: Boolean(session?.accessToken),
      isLoading,
      signIn,
      signOut,
    }),
    [session, isLoading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider.");
  return context;
}

