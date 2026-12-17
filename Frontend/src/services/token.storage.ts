/**
 * Token persistence. sessionStorage (not localStorage) is used on purpose: tokens are wiped when the
 * tab/browser is closed, which limits the exposure window of a stolen token. To keep admins signed in across
 * browser restarts, change `store` to localStorage - nothing else needs to change.
 */
const store = (): Storage | null => {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
};

const ACCESS = 'cpm.access_token';
const REFRESH = 'cpm.refresh_token';
const EXPIRES = 'cpm.expires_at';

export const tokenStorage = {
  getAccess: (): string | null => store()?.getItem(ACCESS) ?? null,
  getRefresh: (): string | null => store()?.getItem(REFRESH) ?? null,
  /** epoch seconds, or null */
  getExpiresAt: (): number | null => {
    const v = Number(store()?.getItem(EXPIRES));
    return Number.isFinite(v) && v > 0 ? v : null;
  },
  set(access: string, refresh: string, expiresAt: number): void {
    const s = store();
    if (!s) return;
    s.setItem(ACCESS, access);
    s.setItem(REFRESH, refresh);
    s.setItem(EXPIRES, String(expiresAt));
  },
  clear(): void {
    const s = store();
    if (!s) return;
    s.removeItem(ACCESS);
    s.removeItem(REFRESH);
    s.removeItem(EXPIRES);
  },
};
