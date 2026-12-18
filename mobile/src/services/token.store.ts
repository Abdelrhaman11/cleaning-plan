import * as SecureStore from 'expo-secure-store';
import type { Profile } from '@/types/api';
import type { StoredSession, TokenStore } from './api.service';

/**
 * Tokens and the cached profile live ONLY in Expo SecureStore (iOS Keychain / Android Keystore) -
 * never in AsyncStorage or in JS memory dumps on disk.
 */
const KEYS = {
  access: 'cpm.access_token',
  refresh: 'cpm.refresh_token',
  expires: 'cpm.expires_at',
  profile: 'cpm.profile',
} as const;

const options: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK };

export const secureTokenStore: TokenStore = {
  async getSession(): Promise<StoredSession | null> {
    const [accessToken, refreshToken, expires] = await Promise.all([
      SecureStore.getItemAsync(KEYS.access),
      SecureStore.getItemAsync(KEYS.refresh),
      SecureStore.getItemAsync(KEYS.expires),
    ]);
    if (!accessToken || !refreshToken) return null;
    const expiresAt = Number(expires);
    return { accessToken, refreshToken, expiresAt: Number.isFinite(expiresAt) && expiresAt > 0 ? expiresAt : 0 };
  },

  async setSession(s: StoredSession): Promise<void> {
    await Promise.all([
      SecureStore.setItemAsync(KEYS.access, s.accessToken, options),
      SecureStore.setItemAsync(KEYS.refresh, s.refreshToken, options),
      SecureStore.setItemAsync(KEYS.expires, String(s.expiresAt), options),
    ]);
  },

  async getProfile(): Promise<Profile | null> {
    try {
      const raw = await SecureStore.getItemAsync(KEYS.profile);
      return raw ? (JSON.parse(raw) as Profile) : null;
    } catch {
      return null;
    }
  },

  async setProfile(profile: Profile): Promise<void> {
    await SecureStore.setItemAsync(KEYS.profile, JSON.stringify(profile), options);
  },

  async clear(): Promise<void> {
    await Promise.all(Object.values(KEYS).map((k) => SecureStore.deleteItemAsync(k)));
  },
};
