'use client';
/**
 * AuthContext — the web app's source of truth for the current user
 * and their org memberships.
 *
 *   - `session` is null when not logged in.
 *   - `activeOrgId` mirrors the JWT's `org` claim; the
 *     `switchOrg` helper calls /v1/orgs/:id/select and refetches /me.
 *   - `csrfToken` is the value to echo in `x-csrf` on every mutating
 *     request (provided by the AuthProvider on /v1/auth/login).
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { authApi } from './api';
import type { Session } from './session';

export interface AuthContextValue {
  session: Session | null;
  loading: boolean;
  error: string | null;
  csrfToken: string | null;
  setCsrfToken: (token: string | null) => void;
  refresh: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  switchOrg: (orgId: string | null) => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [csrfToken, setCsrfToken] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const next = await authApi.me();
      setSession({
        ...next,
        user: {
          ...next.user,
          fullName: next.user.fullName ?? null,
        },
      });
      setError(null);
    } catch (err) {
      setSession(null);
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const login = useCallback(
    async (email: string, password: string) => {
      const r = await authApi.login(email, password);
      setCsrfToken(r.csrfToken);
      await refresh();
    },
    [refresh],
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      setSession(null);
      setCsrfToken(null);
    }
  }, []);

  const switchOrg = useCallback(
    async (orgId: string | null) => {
      if (orgId === null) {
        // Personal mode: clear active org from the JWT.
        // The server endpoint expects an id, so we treat `null` as
        // "no org" and just refresh the session (a follow-up
        // /v1/auth/refresh-access call with no x-organization-id will
        // re-mint an org-less token).
        await refresh();
        return;
      }
      await authApi.selectOrg(orgId);
      await refresh();
    },
    [refresh],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      loading,
      error,
      csrfToken,
      setCsrfToken,
      refresh,
      login,
      logout,
      switchOrg,
    }),
    [session, loading, error, csrfToken, refresh, login, logout, switchOrg],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
