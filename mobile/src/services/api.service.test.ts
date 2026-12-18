import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Profile, SessionTokens } from '@/types/api';
import { ApiError, ApiServices, type StoredSession, type TokenStore } from './api.service';

/* in-memory TokenStore (the app uses Expo SecureStore) */
function memoryStore() {
  let session: StoredSession | null = null;
  let profile: Profile | null = null;
  const store: TokenStore = {
    getSession: async () => session,
    setSession: async (s) => void (session = s),
    getProfile: async () => profile,
    setProfile: async (p) => void (profile = p),
    clear: async () => {
      session = null;
      profile = null;
    },
  };
  return { store, peek: () => ({ session, profile }) };
}

/* tiny fake of the Cleaning Plan backend */
const state = { validAccess: 'access-1', validRefresh: 'refresh-1', refreshCalls: 0, meHits: 0, logoutAuth: undefined as string | undefined, counter: 1 };
const send = (res: ServerResponse, status: number, body: unknown) => {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
};
const readBody = (req: IncomingMessage) =>
  new Promise<Record<string, string>>((resolve) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => resolve(raw ? JSON.parse(raw) : {}));
  });
const unauthorized = { statusCode: 401, error: 'Unauthorized', message: 'Invalid or expired token' };

let server: Server;
let baseUrl = '';

beforeAll(async () => {
  server = createServer(async (req, res) => {
    const url = (req.url ?? '').split('?')[0];
    if (req.method === 'POST' && url === '/auth/login') {
      const b = await readBody(req);
      if (b.password !== 'right') return send(res, 401, { statusCode: 401, error: 'Unauthorized', message: 'Invalid email or password' });
      return send(res, 200, { access_token: state.validAccess, refresh_token: state.validRefresh, token_type: 'bearer', expires_in: 900, expires_at: Math.floor(Date.now() / 1000) + 900, user: { id: 'u1', name: 'Sara', email: 'a@x.com', role: 'staff', status: 'online', created_at: '' } });
    }
    if (req.method === 'POST' && url === '/auth/refresh') {
      state.refreshCalls++;
      const b = await readBody(req);
      if (b.refresh_token !== state.validRefresh) return send(res, 401, { statusCode: 401, error: 'Unauthorized', message: 'Invalid or expired refresh token. Please log in again.' });
      state.counter++;
      state.validAccess = `access-${state.counter}`;
      state.validRefresh = `refresh-${state.counter}`;
      return send(res, 200, { access_token: state.validAccess, refresh_token: state.validRefresh, token_type: 'bearer', expires_in: 900, expires_at: Math.floor(Date.now() / 1000) + 900 });
    }
    if (req.method === 'POST' && url === '/auth/logout') {
      state.logoutAuth = req.headers.authorization;
      return send(res, 200, { message: 'Logged out' });
    }
    if (url === '/auth/me' || url === '/rooms/my') {
      state.meHits++;
      if (req.headers.authorization !== `Bearer ${state.validAccess}`) return send(res, 401, unauthorized);
      return send(res, 200, url === '/rooms/my' ? [] : { id: 'u1', role: 'staff' });
    }
    send(res, 404, { statusCode: 404, error: 'Not Found', message: 'nope' });
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));
beforeEach(() => Object.assign(state, { validAccess: 'access-1', validRefresh: 'refresh-1', refreshCalls: 0, meHits: 0, logoutAuth: undefined, counter: 1 }));

const tokens = (over: Partial<SessionTokens> = {}): SessionTokens => ({
  access_token: 'stale-access',
  refresh_token: 'refresh-1',
  token_type: 'bearer',
  expires_in: 900,
  expires_at: Math.floor(Date.now() / 1000) + 900,
  ...over,
});

describe('ApiServices (mobile)', () => {
  it('normalises backend errors to { statusCode, error, message }', async () => {
    const api = new ApiServices(baseUrl, memoryStore().store);
    const err = await api.login('a@x.com', 'wrong').catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ statusCode: 401, error: 'Unauthorized', message: 'Invalid email or password' });
  });

  it('refreshes once on 401, stores the rotated tokens and retries the request', async () => {
    const m = memoryStore();
    const api = new ApiServices(baseUrl, m.store);
    await api.startSession(tokens());
    await expect(api.me()).resolves.toMatchObject({ role: 'staff' });
    expect(state.refreshCalls).toBe(1);
    expect(m.peek().session).toMatchObject({ accessToken: 'access-2', refreshToken: 'refresh-2' });
  });

  it('shares ONE refresh between concurrent requests', async () => {
    const api = new ApiServices(baseUrl, memoryStore().store);
    await api.startSession(tokens());
    await Promise.all([api.me(), api.myRooms(), api.me()]);
    expect(state.refreshCalls).toBe(1);
  });

  it('refreshes proactively when the token is about to expire', async () => {
    const api = new ApiServices(baseUrl, memoryStore().store);
    await api.startSession(tokens({ expires_at: Math.floor(Date.now() / 1000) + 5 }));
    await api.me();
    expect(state.refreshCalls).toBe(1);
    expect(state.meHits).toBe(1);
  });

  it('auto-logs out (wipes the store + notifies the app) when the refresh token is rejected', async () => {
    const m = memoryStore();
    const api = new ApiServices(baseUrl, m.store);
    const expired = vi.fn();
    api.setSessionExpiredHandler(expired);
    await api.startSession(tokens({ refresh_token: 'revoked' }));
    await expect(api.me()).rejects.toMatchObject({ statusCode: 401 });
    expect(expired).toHaveBeenCalled();
    expect(api.getAccessToken()).toBeNull();
    expect(m.peek().session).toBeNull();
  });

  it('keeps the session when the server is unreachable (offline use)', async () => {
    const m = memoryStore();
    const api = new ApiServices('http://127.0.0.1:1', m.store);
    const expired = vi.fn();
    api.setSessionExpiredHandler(expired);
    await api.startSession(tokens());
    const err = await api.me().catch((e) => e);
    expect(err).toMatchObject({ statusCode: 0, error: 'Network Error' });
    expect(err.isNetworkError).toBe(true);
    expect(expired).not.toHaveBeenCalled();
    expect(m.peek().session?.refreshToken).toBe('refresh-1');
  });

  it('restore() reloads a saved session and the cached profile', async () => {
    const m = memoryStore();
    const first = new ApiServices(baseUrl, m.store);
    const profile: Profile = { id: 'u1', name: 'Sara', email: 'a@x.com', role: 'staff', status: 'online', created_at: '' };
    await first.startSession(tokens({ access_token: 'access-1' }), profile);

    const second = new ApiServices(baseUrl, m.store);
    await expect(second.restore()).resolves.toEqual({ hasSession: true, cachedProfile: profile });
    await expect(second.me()).resolves.toMatchObject({ role: 'staff' });
  });

  it('logout revokes server-side and always wipes local tokens, even offline', async () => {
    const m = memoryStore();
    const api = new ApiServices(baseUrl, m.store);
    await api.startSession(tokens({ access_token: 'access-1' }));
    await api.logout();
    expect(state.logoutAuth).toBe('Bearer access-1');
    expect(m.peek().session).toBeNull();

    const m2 = memoryStore();
    const offline = new ApiServices('http://127.0.0.1:1', m2.store);
    await offline.startSession(tokens());
    await offline.logout();
    expect(offline.getAccessToken()).toBeNull();
    expect(m2.peek().session).toBeNull();
  });
});
