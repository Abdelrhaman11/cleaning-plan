import axios, { type AxiosError, type AxiosInstance, type AxiosRequestConfig, type InternalAxiosRequestConfig } from 'axios';
import type {
  CreateScanResponse,
  ErrorBody,
  LoginResponse,
  MessageResponse,
  Paginated,
  PhotoFile,
  PhotoResponse,
  Profile,
  RegisterResponse,
  ScanPayload,
  ScanView,
  SessionTokens,
  SyncResponse,
  TodayRoom,
} from '@/types/api';

/** Normalised error: always { statusCode, error, message } - same shape as the backend. statusCode 0 = no network. */
export class ApiError extends Error implements ErrorBody {
  readonly statusCode: number;
  readonly error: string;

  constructor(statusCode: number, error: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.error = error;
  }

  get isNetworkError(): boolean {
    return this.statusCode === 0;
  }
}

/** Persistence abstraction (Expo SecureStore in the app, an in-memory map in tests). */
export interface StoredSession {
  accessToken: string;
  refreshToken: string;
  /** epoch seconds */
  expiresAt: number;
}

export interface TokenStore {
  getSession(): Promise<StoredSession | null>;
  setSession(session: StoredSession): Promise<void>;
  getProfile(): Promise<Profile | null>;
  setProfile(profile: Profile): Promise<void>;
  clear(): Promise<void>;
}

const isErrorBody = (d: unknown): d is ErrorBody =>
  typeof d === 'object' && d !== null && typeof (d as ErrorBody).statusCode === 'number' && typeof (d as ErrorBody).message === 'string';

function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err;
  if (axios.isAxiosError(err)) {
    if (err.response) {
      const body: unknown = err.response.data;
      if (isErrorBody(body)) return new ApiError(body.statusCode, body.error, body.message);
      return new ApiError(err.response.status, 'Error', 'Unexpected response from the server');
    }
    if (err.code === 'ECONNABORTED') return new ApiError(0, 'Timeout', 'The server took too long to respond.');
    return new ApiError(0, 'Network Error', 'Cannot reach the server. Check your connection and try again.');
  }
  return new ApiError(500, 'Error', 'Something went wrong');
}

type RetryableConfig = InternalAxiosRequestConfig & { _retried?: boolean };

/** Endpoints that never carry a token and never trigger a refresh. */
const PUBLIC_PATHS = ['/auth/login', '/auth/register', '/auth/refresh', '/auth/forgot-password', '/auth/reset-password'];
const isPublic = (url?: string) => PUBLIC_PATHS.some((p) => (url ?? '').startsWith(p));

/** Refresh proactively when the access token expires within this many seconds. */
const REFRESH_SKEW_SECONDS = 30;

export class ApiServices {
  #token: string | null = null;
  #session: StoredSession | null = null;
  #http: AxiosInstance;
  /** no interceptors: used for login / refresh / revoke */
  #raw: AxiosInstance;
  #refreshing: Promise<string> | null = null;
  #onSessionExpired: (() => void) | null = null;
  #store: TokenStore;

  constructor(baseURL: string, store: TokenStore) {
    this.#store = store;
    this.#raw = axios.create({ baseURL, timeout: 20_000 });
    this.#http = axios.create({ baseURL, timeout: 30_000 });
    this.#http.interceptors.request.use((config) => this.#beforeRequest(config));
    this.#http.interceptors.response.use(
      (res) => res,
      (error: AxiosError) => this.#onResponseError(error),
    );
  }

  /* ------------------------------------------------ session handling */
  setToken(token: string | null): void {
    this.#token = token;
  }

  getAccessToken(): string | null {
    return this.#token;
  }

  /** Called when the refresh token is rejected: the app must go back to the login screen. */
  setSessionExpiredHandler(fn: (() => void) | null): void {
    this.#onSessionExpired = fn;
  }

  /** Load a previously saved session (call once at app start). Returns the cached profile for offline start-up. */
  async restore(): Promise<{ hasSession: boolean; cachedProfile: Profile | null }> {
    const stored = await this.#store.getSession();
    this.#session = stored;
    this.#token = stored?.accessToken ?? null;
    return { hasSession: !!stored, cachedProfile: stored ? await this.#store.getProfile() : null };
  }

  hasSession(): boolean {
    return !!this.#session;
  }

  async startSession(tokens: SessionTokens, profile?: Profile): Promise<void> {
    this.#session = { accessToken: tokens.access_token, refreshToken: tokens.refresh_token, expiresAt: tokens.expires_at };
    this.#token = tokens.access_token;
    await this.#store.setSession(this.#session);
    if (profile) await this.#store.setProfile(profile);
  }

  async saveProfile(profile: Profile): Promise<void> {
    await this.#store.setProfile(profile);
  }

  /** Wipes memory and secure storage. */
  async clearSession(): Promise<void> {
    this.#session = null;
    this.#token = null;
    await this.#store.clear();
  }

  async #beforeRequest(config: InternalAxiosRequestConfig): Promise<InternalAxiosRequestConfig> {
    if (isPublic(config.url)) return config;

    const s = this.#session;
    if (s && s.expiresAt * 1000 - Date.now() < REFRESH_SKEW_SECONDS * 1000) {
      try {
        await this.refreshSession();
      } catch {
        /* a genuinely dead session ends cleanly through the 401 path / expiry handler */
      }
    }
    if (this.#token) config.headers.set('Authorization', `Bearer ${this.#token}`);
    return config;
  }

  async #onResponseError(error: AxiosError): Promise<never | unknown> {
    const config = error.config as RetryableConfig | undefined;

    if (error.response?.status === 401 && config && !config._retried && !isPublic(config.url) && this.#session) {
      config._retried = true;
      try {
        // another request may have renewed the token while this one was in flight: reuse it instead of refreshing again
        const sent = String(config.headers.get('Authorization') ?? '');
        const token = this.#token && sent !== `Bearer ${this.#token}` ? this.#token : await this.refreshSession();
        config.headers.set('Authorization', `Bearer ${token}`);
        return await this.#http.request(config); // retry exactly once
      } catch (retryErr) {
        throw toApiError(retryErr);
      }
    }
    if (error.response?.status === 401 && !isPublic(config?.url) && !this.#session) {
      this.#onSessionExpired?.();
    }
    throw toApiError(error);
  }

  /**
   * Single-flight refresh: concurrent 401s share one POST /auth/refresh. Refresh tokens rotate, so the new pair
   * replaces the stored one. A rejected refresh token ends the session (auto-logout); a network failure does not.
   */
  refreshSession(): Promise<string> {
    if (!this.#refreshing) {
      this.#refreshing = (async () => {
        const refreshToken = this.#session?.refreshToken;
        if (!refreshToken) throw new ApiError(401, 'Unauthorized', 'Session expired');
        try {
          const { data } = await this.#raw.post<SessionTokens>('/auth/refresh', { refresh_token: refreshToken });
          await this.startSession(data);
          return data.access_token;
        } catch (err) {
          const apiErr = toApiError(err);
          if (apiErr.statusCode >= 400 && apiErr.statusCode < 500 && apiErr.statusCode !== 429) {
            await this.clearSession();
            this.#onSessionExpired?.();
          }
          throw apiErr;
        } finally {
          this.#refreshing = null;
        }
      })();
    }
    return this.#refreshing;
  }

  /* ---------------------------------------------------------- helpers */
  async #request<T>(config: AxiosRequestConfig, client: AxiosInstance = this.#http): Promise<T> {
    try {
      return (await client.request<T>(config)).data;
    } catch (err) {
      throw toApiError(err);
    }
  }

  /* -------------------------------------------------------------- auth */
  login(email: string, password: string): Promise<LoginResponse> {
    return this.#request({ method: 'POST', url: '/auth/login', data: { email, password } }, this.#raw);
  }

  register(name: string, email: string, password: string): Promise<RegisterResponse> {
    return this.#request({ method: 'POST', url: '/auth/register', data: { name, email, password } }, this.#raw);
  }

  /** Supabase sends the reset email (with a numeric code). Same answer for unknown emails; max 3 per hour per email. */
  forgotPassword(email: string): Promise<MessageResponse> {
    return this.#request({ method: 'POST', url: '/auth/forgot-password', data: { email } }, this.#raw);
  }

  resetPassword(email: string, code: string, password: string): Promise<MessageResponse> {
    return this.#request({ method: 'POST', url: '/auth/reset-password', data: { email, code, password } }, this.#raw);
  }

  me(): Promise<Profile> {
    return this.#request({ method: 'GET', url: '/auth/me' });
  }

  /** Server-side revoke followed by a local wipe - the wipe always happens, even offline. */
  async logout(): Promise<void> {
    try {
      if (this.#token) await this.#request({ method: 'POST', url: '/auth/logout', timeout: 8000 });
    } catch {
      /* local session is cleared regardless */
    } finally {
      await this.clearSession();
    }
  }

  /** Revoke a session explicitly with a given access token. */
  async revokeSession(accessToken: string): Promise<void> {
    try {
      await this.#request({ method: 'POST', url: '/auth/logout', headers: { Authorization: `Bearer ${accessToken}` } }, this.#raw);
    } catch {
      /* best effort */
    }
  }

  /* ------------------------------------------------------------ rooms */
  myRooms(): Promise<TodayRoom[]> {
    return this.#request({ method: 'GET', url: '/rooms/my' });
  }

  /* ------------------------------------------------------------ scans */
  createScan(payload: ScanPayload): Promise<CreateScanResponse> {
    return this.#request({ method: 'POST', url: '/scans', data: payload });
  }

  /** Batch sync of the offline queue (max 100 per call). Duplicates come back as status "duplicate". */
  syncScans(scans: ScanPayload[]): Promise<SyncResponse> {
    return this.#request({ method: 'POST', url: '/scans/sync', data: { scans }, timeout: 60_000 });
  }

  /** multipart upload of the proof photo (JPEG / PNG / WebP, size limited by the backend) */
  uploadPhoto(scanId: string, file: PhotoFile): Promise<PhotoResponse> {
    const form = new FormData();
    // React Native's FormData accepts { uri, name, type } file descriptors
    form.append('photo', { uri: file.uri, name: file.name, type: file.type } as unknown as Blob);
    return this.#request({
      method: 'POST',
      url: `/scans/${scanId}/photo`,
      data: form,
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 60_000,
    });
  }

  myScans(page = 1, limit = 20): Promise<Paginated<ScanView>> {
    return this.#request({ method: 'GET', url: '/scans/my', params: { page, limit } });
  }
}
