import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { apiServices } from '@/services';
import type { Profile } from '@/types/api';
import { useToast } from './ToastContext';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

interface AuthContextValue {
  status: AuthStatus;
  user: Profile | null;
  login: (email: string, password: string) => Promise<void>;
  /** resolves true when the account can be used right away, false when the email must be confirmed first */
  register: (name: string, email: string, password: string) => Promise<{ needsConfirmation: boolean; message: string }>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const toast = useToast();
  const toastRef = useRef(toast);
  toastRef.current = toast;

  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<Profile | null>(null);
  const expiredNotified = useRef(false);

  const signedIn = useCallback((profile: Profile) => {
    expiredNotified.current = false;
    setUser(profile);
    setStatus('authenticated');
  }, []);

  // refresh token rejected / session revoked -> automatic, clean logout
  useEffect(() => {
    apiServices.setSessionExpiredHandler(() => {
      setUser(null);
      setStatus('unauthenticated');
      if (!expiredNotified.current) {
        expiredNotified.current = true;
        toastRef.current.error('Your session has expired. Please sign in again.');
      }
    });
    return () => apiServices.setSessionExpiredHandler(null);
  }, []);

  // Restore the session from SecureStore at start-up.
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { hasSession, cachedProfile } = await apiServices.restore();
        if (!hasSession) {
          if (active) setStatus('unauthenticated');
          return;
        }
        try {
          const me = await apiServices.me(); // verifies the token (refreshes it if needed)
          await apiServices.saveProfile(me);
          if (active) signedIn(me);
        } catch (err) {
          const offline = err instanceof Error && 'statusCode' in err && (err as { statusCode: number }).statusCode === 0;
          if (offline && cachedProfile) {
            // no connection at start-up: the saved session keeps working (offline scan buffer)
            if (active) signedIn(cachedProfile);
          } else {
            await apiServices.clearSession();
            if (active) {
              setUser(null);
              setStatus('unauthenticated');
            }
          }
        }
      } catch {
        if (active) setStatus('unauthenticated');
      }
    })();
    return () => {
      active = false;
    };
  }, [signedIn]);

  const login = useCallback(
    async (email: string, password: string) => {
      const session = await apiServices.login(email, password);
      await apiServices.startSession(session, session.user);
      signedIn(session.user);
    },
    [signedIn],
  );

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const result = await apiServices.register(name, email, password);
      if (result.session) {
        // email confirmation is disabled on the Supabase project: the account is usable immediately
        await apiServices.startSession(result.session);
        const me = await apiServices.me();
        await apiServices.saveProfile(me);
        signedIn(me);
        return { needsConfirmation: false, message: result.message };
      }
      return { needsConfirmation: true, message: result.message };
    },
    [signedIn],
  );

  const logout = useCallback(async () => {
    await apiServices.logout(); // server-side revoke + wipe SecureStore (always)
    setUser(null);
    setStatus('unauthenticated');
  }, []);

  const value = useMemo<AuthContextValue>(() => ({ status, user, login, register, logout }), [status, user, login, register, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
