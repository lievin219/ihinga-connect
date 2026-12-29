import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  api, loadSession, onUnauthorized, revokeSession, saveSession, sessionFromResponse,
  type Role, type Session, type SessionResponse, type User,
} from "../api/client";
import { useI18n } from "../i18n";

interface AuthValue {
  user: User | null;
  sessionExpired: boolean;
  login: (phone: string, password: string) => Promise<User>;
  logout: () => void;
  setUser: (user: User) => void;
  hasRole: (...roles: Role[]) => boolean;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(loadSession);
  const [sessionExpired, setSessionExpired] = useState(false);
  const { setLanguage } = useI18n();

  const expire = useCallback(() => {
    saveSession(null);
    setSession(null);
    setSessionExpired(true);
  }, []);

  useEffect(() => {
    onUnauthorized(expire);
    return () => onUnauthorized(null);
  }, [expire]);

  // Follow sign-in and sign-out in other tabs. Token refreshes keep the same user, so only
  // a change of user (or none) updates the state.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== null && event.key !== "ihinga.session") return;
      const next = loadSession();
      setSession((current) => (current?.user.id === next?.user.id ? current : next));
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // A session saved before refresh tokens existed still ends when its access token does.
  useEffect(() => {
    if (!session || session.refreshToken) return undefined;
    const timer = window.setTimeout(expire, Math.max(0, session.expiresAt - Date.now()));
    return () => window.clearTimeout(timer);
  }, [session, expire]);

  const login = useCallback(async (phone: string, password: string) => {
    const result = await api<SessionResponse>("/api/auth/login", { method: "POST", body: { phone, password } });
    const next = sessionFromResponse(result);
    saveSession(next);
    setSession(next);
    setSessionExpired(false);
    setLanguage(result.user.preferredLanguage);
    return result.user;
  }, [setLanguage]);

  const logout = useCallback(() => {
    void revokeSession(loadSession());
    saveSession(null);
    setSession(null);
    setSessionExpired(false);
  }, []);

  const setUser = useCallback((user: User) => {
    setSession((current) => {
      if (!current) return current;
      // Keep the newest tokens: a refresh may have replaced them since this state was set.
      const stored = loadSession();
      const next = { ...(stored ?? current), user };
      saveSession(next);
      return next;
    });
  }, []);

  const value = useMemo<AuthValue>(() => ({
    user: session?.user ?? null,
    sessionExpired,
    login,
    logout,
    setUser,
    hasRole: (...roles) => Boolean(session && roles.includes(session.user.role)),
  }), [session, sessionExpired, login, logout, setUser]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}
