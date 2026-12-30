/**
 * Context-based session provider (deliberate deviation: plain React context
 * + useState instead of a Zustand store — recorded in docs/MEMORY.md).
 *
 * On mount it restores the session from the stored access token via
 * GET /api/auth/me. All token persistence is via localStorage
 * (see api.ts STORAGE_KEYS). The provider never logs PII; errors from the
 * API surface as thrown values for the pages to render.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  clearSessionStorage,
  forgotPassword as apiForgotPassword,
  getAccessToken,
  login as apiLogin,
  logout as apiLogout,
  me as apiMe,
  resendOtp as apiResendOtp,
  resetPassword as apiResetPassword,
  signup as apiSignup,
  storeSessionTokens,
  verifyOtp as apiVerifyOtp,
  type SessionUser,
} from './api';

export type SessionStatus = 'restoring' | 'authenticated' | 'unauthenticated';

export interface SessionContextValue {
  status: SessionStatus;
  user: SessionUser | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  /** Persist the returned tokens and enter the authenticated state. */
  login(email: string, password: string): Promise<SessionUser>;
  /** Start Google OAuth: opens Google's consent screen in the same tab.
   *  The callback lands on /auth/google/callback which stores tokens and
   *  redirects to /dashboard. Synchronous by design: it is a full-page
   *  navigation to the backend's /api/auth/google endpoint, so there is
   *  nothing to await. */
  loginWithGoogle(): void;
  /** Store tokens returned by the Google OAuth callback and restore the
   *  session (fetches the user profile via /me). */
  receiveGoogleTokens(accessToken: string, refreshToken: string): Promise<void>;
  signup(input: { fullName?: string; email: string; password: string }): Promise<{
    user: SessionUser;
    devOtp?: string;
  }>;
  /** Returns the dev-only OTP when the backend is on the memory adapter. */
  resendOtp(email: string): Promise<string | undefined>;
  verifyOtp(email: string, code: string): Promise<SessionUser>;
  /** Returns the dev-only OTP when the backend is on the memory adapter. */
  forgotPassword(email: string): Promise<string | undefined>;
  resetPassword(email: string, code: string, newPassword: string): Promise<void>;
  /** Clears local tokens and drops the server-side session. */
  logout(): Promise<void>;
  /** Re-fetch the profile via GET /me (after a PATCH /api/auth/me) and update
   * the session state. Throws ApiError if the token is no longer valid. */
  refreshUser(): Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  // Derive the initial state during render: a stored token means "restoring",
  // otherwise we're already settled as signed-out (no sync setState in the
  // mount effect below).
  const [status, setStatus] = useState<SessionStatus>(() =>
    getAccessToken() ? 'restoring' : 'unauthenticated',
  );
  const [user, setUser] = useState<SessionUser | null>(null);

  // Restore on mount: only a stored token gets us to /me; any failure
  // (bad token, provider down) falls back to signed-out, never half-state.
  useEffect(() => {
    if (!getAccessToken()) return;
    apiMe()
      .then((res) => {
        setUser(res.user);
        setStatus('authenticated');
      })
      .catch(() => {
        clearSessionStorage();
        setUser(null);
        setStatus('unauthenticated');
      });
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await apiLogin(email, password);
    storeSessionTokens(res.accessToken, res.refreshToken);
    setUser(res.user);
    setStatus('authenticated');
    return res.user;
  }, []);

  const loginWithGoogle = useCallback(() => {
    window.location.href = `${import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000'}/api/auth/google`;
  }, []);

  const receiveGoogleTokens = useCallback(async (accessToken: string, refreshToken: string) => {
    storeSessionTokens(accessToken, refreshToken);
    try {
      const res = await apiMe();
      setUser(res.user);
      setStatus('authenticated');
    } catch {
      clearSessionStorage();
      setUser(null);
      setStatus('unauthenticated');
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiLogout();
    } catch {
      // Even if the server refuses, clear the local session.
    }
    clearSessionStorage();
    setUser(null);
    setStatus('unauthenticated');
  }, []);

  const signup = useCallback(
    (input: { fullName?: string; email: string; password: string }) => apiSignup(input),
    [],
  );
  const refreshUser = useCallback(async () => {
    const res = await apiMe();
    setUser(res.user);
  }, []);
  const resendOtp = useCallback(
    async (email: string) => (await apiResendOtp(email)).devOtp,
    [],
  );
  const verifyOtp = useCallback((email: string, code: string) => apiVerifyOtp(email, code), []);
  const forgotPassword = useCallback(
    async (email: string) => (await apiForgotPassword(email)).devOtp,
    [],
  );
  const resetPassword = useCallback(
    (email: string, code: string, newPassword: string) => apiResetPassword(email, code, newPassword),
    [],
  );

  const value = useMemo<SessionContextValue>(
    () => ({
      status,
      user,
      isAuthenticated: status === 'authenticated',
      isAdmin: user?.role === 'admin',
      login,
      loginWithGoogle,
      receiveGoogleTokens,
      signup,
      resendOtp,
      verifyOtp,
      forgotPassword,
      resetPassword,
      logout,
      refreshUser,
    }),
    [status, user, login, loginWithGoogle, receiveGoogleTokens, signup, resendOtp, verifyOtp, forgotPassword, resetPassword, logout, refreshUser],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used inside a <SessionProvider>');
  return ctx;
}
