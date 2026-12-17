import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import toast from 'react-hot-toast';
import { ApiError, apiServices } from '@/services/api.service';
import type { Profile } from '@/types/api';

interface AuthContextValue {
  user: Profile | null;
  isAuthenticated: boolean;
  /** true while a stored session is being verified on first load */
  isInitializing: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthContextProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Profile | null>(null);
  const [isInitializing, setIsInitializing] = useState<boolean>(apiServices.hasStoredSession());

  // refresh token rejected (expired / revoked / reused) -> clean sign-out
  useEffect(() => {
    apiServices.setSessionExpiredHandler(() => {
      setUser(null);
      toast.error('Your session has expired. Please sign in again.', { id: 'session-expired' });
    });
    return () => apiServices.setSessionExpiredHandler(null);
  }, []);

  // Restore the session: never trust what is stored - ask the server who we are and require role = admin.
  useEffect(() => {
    if (!apiServices.hasStoredSession()) return;
    let active = true;
    (async () => {
      try {
        const me = await apiServices.me();
        if (!active) return;
        if (me.role !== 'admin') {
          await apiServices.logout();
          setUser(null);
        } else {
          setUser(me);
        }
      } catch {
        // invalid / expired session or server unreachable: never keep a half-verified session
        apiServices.clearSession();
        if (active) setUser(null);
      } finally {
        if (active) setIsInitializing(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const session = await apiServices.login(email, password);
    // Only administrators may use the dashboard: otherwise revoke the freshly created session right away.
    if (session.user.role !== 'admin') {
      await apiServices.revokeSession(session.access_token);
      throw new ApiError(403, 'Forbidden', 'This dashboard is for administrator accounts only.');
    }
    apiServices.startSession(session);
    setUser(session.user);
  }, []);

  const logout = useCallback(async () => {
    await apiServices.logout(); // server-side revoke + wipe local tokens
    setUser(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ user, isAuthenticated: !!user && user.role === 'admin', isInitializing, login, logout }),
    [user, isInitializing, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthContextProvider>');
  return ctx;
}
