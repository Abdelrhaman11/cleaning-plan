import axios, { type AxiosError, type AxiosInstance, type AxiosRequestConfig, type InternalAxiosRequestConfig } from 'axios';
import type {
  AuditEntry,
  AuditQuery,
  AuditVerification,
  ErrorBody,
  LoginResponse,
  OverdueQuery,
  OverdueReport,
  Paginated,
  Profile,
  ProofQuery,
  Room,
  RoomInput,
  RoomPatch,
  ScanView,
  ScansQuery,
  Schedule,
  ScheduleInput,
  SchedulePatch,
  SessionTokens,
  Summary,
} from '@/types/api';
import { tokenStorage } from './token.storage';

/** Normalised error: always { statusCode, error, message } (same shape as the backend). */
export class ApiError extends Error implements ErrorBody {
  readonly statusCode: number;
  readonly error: string;

  constructor(statusCode: number, error: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.error = error;
  }
}

const isErrorBody = (d: unknown): d is ErrorBody =>
  typeof d === 'object' &&
  d !== null &&
  typeof (d as ErrorBody).statusCode === 'number' &&
  typeof (d as ErrorBody).message === 'string';

async function readBody(data: unknown): Promise<unknown> {
  // blob responses (exports) carry JSON errors inside a Blob
  if (typeof Blob !== 'undefined' && data instanceof Blob) {
    try {
      return JSON.parse(await data.text());
    } catch {
      return null;
    }
  }
  return data;
}

async function toApiError(err: unknown): Promise<ApiError> {
  if (err instanceof ApiError) return err;
  if (axios.isAxiosError(err)) {
    if (err.response) {
      const body = await readBody(err.response.data);
      if (isErrorBody(body)) return new ApiError(body.statusCode, body.error, body.message);
      return new ApiError(err.response.status, 'Error', 'Unexpected response from the server');
    }
    if (axios.isCancel(err)) return new ApiError(0, 'Canceled', 'Request canceled');
    return new ApiError(0, 'Network Error', 'Cannot reach the server. Check your connection and try again.');
  }
  return new ApiError(500, 'Error', 'Something went wrong');
}

type RetryableConfig = InternalAxiosRequestConfig & { _retried?: boolean };

/** Endpoints that must never carry a token or trigger a refresh. */
const PUBLIC_PATHS = ['/auth/login', '/auth/refresh'];
const isPublic = (url?: string) => PUBLIC_PATHS.some((p) => (url ?? '').startsWith(p));

/** Refresh proactively when the access token expires within this many seconds. */
const REFRESH_SKEW_SECONDS = 30;

const baseURL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, '') || 'http://localhost:3000';

class ApiServices {
  #token: string | null = tokenStorage.getAccess();
  #http: AxiosInstance;
  /** no interceptors: used for login / refresh / revoke */
  #raw: AxiosInstance;
  #refreshing: Promise<string> | null = null;
  #onSessionExpired: (() => void) | null = null;
  #tokenListeners = new Set<(token: string | null) => void>();

  constructor(url: string = baseURL) {
    this.#raw = axios.create({ baseURL: url, timeout: 20_000 });
    this.#http = axios.create({ baseURL: url, timeout: 30_000 });
    this.#http.interceptors.request.use((config) => this.#beforeRequest(config));
    this.#http.interceptors.response.use(
      (res) => res,
      (error: AxiosError) => this.#onResponseError(error),
    );
  }

  /* ------------------------------------------------ token handling */
  setToken(token: string | null): void {
    this.#token = token;
    this.#tokenListeners.forEach((fn) => fn(token));
  }

  getAccessToken(): string | null {
    return this.#token;
  }

  /** Called when the refresh token is rejected: the UI must send the user back to the login page. */
  setSessionExpiredHandler(fn: (() => void) | null): void {
    this.#onSessionExpired = fn;
  }

  onTokenChange(fn: (token: string | null) => void): () => void {
    this.#tokenListeners.add(fn);
    return () => this.#tokenListeners.delete(fn);
  }

  hasStoredSession(): boolean {
    return !!tokenStorage.getRefresh();
  }

  startSession(s: SessionTokens): void {
    tokenStorage.set(s.access_token, s.refresh_token, s.expires_at);
    this.setToken(s.access_token);
  }

  clearSession(): void {
    tokenStorage.clear();
    this.setToken(null);
  }

  async #beforeRequest(config: InternalAxiosRequestConfig): Promise<InternalAxiosRequestConfig> {
    if (isPublic(config.url)) return config;

    const expiresAt = tokenStorage.getExpiresAt();
    if (this.#token && expiresAt && expiresAt * 1000 - Date.now() < REFRESH_SKEW_SECONDS * 1000 && tokenStorage.getRefresh()) {
      try {
        await this.refreshSession();
      } catch {
        /* if it really expired the 401 below ends the session cleanly */
      }
    }
    if (this.#token) config.headers.set('Authorization', `Bearer ${this.#token}`);
    return config;
  }

  async #onResponseError(error: AxiosError): Promise<never | unknown> {
    const config = error.config as RetryableConfig | undefined;

    if (error.response?.status === 401 && config && !config._retried && !isPublic(config.url) && tokenStorage.getRefresh()) {
      config._retried = true;
      try {
        // If another request already renewed the token while this one was in flight, just reuse the new token
        // (prevents a second refresh with an already-rotated refresh token).
        const sent = String(config.headers.get('Authorization') ?? '');
        const token = this.#token && sent !== `Bearer ${this.#token}` ? this.#token : await this.refreshSession();
        config.headers.set('Authorization', `Bearer ${token}`);
        return await this.#http.request(config); // retry once with the new token
      } catch (retryErr) {
        throw await toApiError(retryErr);
      }
    }
    if (error.response?.status === 401 && !isPublic(config?.url) && !tokenStorage.getRefresh()) {
      this.clearSession();
      this.#onSessionExpired?.();
    }
    throw await toApiError(error);
  }

  /**
   * Single-flight refresh: concurrent 401s share one POST /auth/refresh.
   * Refresh tokens rotate, so the new pair replaces the stored one.
   * A rejected refresh token ends the session; a network failure does NOT (the user can retry).
   */
  refreshSession(): Promise<string> {
    if (!this.#refreshing) {
      this.#refreshing = (async () => {
        const refreshToken = tokenStorage.getRefresh();
        if (!refreshToken) throw new ApiError(401, 'Unauthorized', 'Session expired');
        try {
          const { data } = await this.#raw.post<SessionTokens>('/auth/refresh', { refresh_token: refreshToken });
          this.startSession(data);
          return data.access_token;
        } catch (err) {
          const apiErr = await toApiError(err);
          if (apiErr.statusCode >= 400 && apiErr.statusCode < 500 && apiErr.statusCode !== 429) {
            this.clearSession();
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

  /* ------------------------------------------------------- helpers */
  async #get<T>(url: string, params?: object, config?: AxiosRequestConfig): Promise<T> {
    const res = await this.#http.get<T>(url, { params: cleanParams(params), ...config });
    return res.data;
  }

  /* ---------------------------------------------------------- auth */
  async login(email: string, password: string): Promise<LoginResponse> {
    try {
      const res = await this.#raw.post<LoginResponse>('/auth/login', { email, password });
      return res.data;
    } catch (err) {
      throw await toApiError(err);
    }
  }

  /** Revoke a session explicitly with a given access token (used when a non-admin tries to sign in). */
  async revokeSession(accessToken: string): Promise<void> {
    try {
      await this.#raw.post('/auth/logout', undefined, { headers: { Authorization: `Bearer ${accessToken}` } });
    } catch {
      /* best effort */
    }
  }

  /** Server-side logout (invalidates the session) followed by a local wipe - the wipe always happens. */
  async logout(): Promise<void> {
    try {
      if (this.#token) await this.#http.post('/auth/logout');
    } catch {
      /* the local session is cleared regardless */
    } finally {
      this.clearSession();
    }
  }

  me(): Promise<Profile> {
    return this.#get<Profile>('/auth/me');
  }

  /* ------------------------------------------------------- reports */
  summary(): Promise<Summary> {
    return this.#get<Summary>('/reports/summary');
  }

  overdue(q: OverdueQuery): Promise<OverdueReport> {
    return this.#get<OverdueReport>('/reports/overdue', q);
  }

  async exportProof(q: ProofQuery): Promise<{ blob: Blob; filename: string }> {
    const res = await this.#http.get<Blob>('/reports/proof', { params: cleanParams(q), responseType: 'blob' });
    const cd = String(res.headers['content-disposition'] ?? '');
    const filename = /filename="?([^";]+)"?/i.exec(cd)?.[1] ?? `proof-${q.from}_${q.to}.${q.format}`;
    return { blob: res.data, filename };
  }

  /* --------------------------------------------------------- rooms */
  rooms(): Promise<Room[]> {
    return this.#get<Room[]>('/rooms');
  }

  async createRoom(input: RoomInput): Promise<Room> {
    return (await this.#http.post<Room>('/rooms', input)).data;
  }

  async updateRoom(id: string, patch: RoomPatch): Promise<Room> {
    return (await this.#http.patch<Room>(`/rooms/${id}`, patch)).data;
  }

  /** printable QR (SVG markup, rendered through an <img>, never injected as HTML) */
  qrSvg(id: string): Promise<string> {
    return this.#get<string>(`/rooms/${id}/qr`, { format: 'svg' }, { responseType: 'text', transformResponse: (d) => d });
  }

  async qrPng(id: string): Promise<Blob> {
    return (await this.#http.get<Blob>(`/rooms/${id}/qr`, { params: { format: 'png' }, responseType: 'blob' })).data;
  }

  async createSchedule(roomId: string, input: ScheduleInput): Promise<Schedule> {
    return (await this.#http.post<Schedule>(`/rooms/${roomId}/schedules`, input)).data;
  }

  async updateSchedule(id: string, patch: SchedulePatch): Promise<Schedule> {
    return (await this.#http.patch<Schedule>(`/schedules/${id}`, patch)).data;
  }

  users(role?: 'admin' | 'staff'): Promise<Profile[]> {
    return this.#get<Profile[]>('/users', { role });
  }

  /* ----------------------------------------------- scans & audit */
  scans(q: ScansQuery, signal?: AbortSignal): Promise<Paginated<ScanView>> {
    return this.#get<Paginated<ScanView>>('/scans', q, { signal });
  }

  audit(q: AuditQuery, signal?: AbortSignal): Promise<Paginated<AuditEntry>> {
    return this.#get<Paginated<AuditEntry>>('/audit', q, { signal });
  }

  verifyAudit(): Promise<AuditVerification> {
    return this.#get<AuditVerification>('/audit/verify');
  }
}

/** drop empty values so "" never reaches the backend's Zod validation */
function cleanParams(params?: object): Record<string, unknown> | undefined {
  if (!params) return undefined;
  return Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''));
}

export { ApiServices };
export const apiServices = new ApiServices();
