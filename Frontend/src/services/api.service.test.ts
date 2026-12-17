import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SessionTokens } from '@/types/api';

/* ---- in-memory sessionStorage so the token storage works in the node test environment ---- */
const mem = new Map<string, string>();
vi.stubGlobal('window', {
  sessionStorage: {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => void mem.set(k, v),
    removeItem: (k: string) => void mem.delete(k),
  },
});

/* ---- tiny fake of the Cleaning Plan backend ---- */
const state = { validAccess: 'access-1', validRefresh: 'refresh-1', refreshCalls: 0, meHits: 0, refreshFails: false, logoutAuth: '' as string | undefined, counter: 1 };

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
type ApiServicesCtor = typeof import('./api.service').ApiServices;
let ApiServices: ApiServicesCtor;
let ApiError: typeof import('./api.service').ApiError;

beforeAll(async () => {
  ({ ApiServices, ApiError } = await import('./api.service'));
  server = createServer(async (req, res) => {
    const url = (req.url ?? '').split('?')[0];
    if (req.method === 'POST' && url === '/auth/login') {
      const b = await readBody(req);
      if (b.password !== 'right') return send(res, 401, { statusCode: 401, error: 'Unauthorized', message: 'Invalid email or password' });
      return send(res, 200, { access_token: state.validAccess, refresh_token: state.validRefresh, token_type: 'bearer', expires_in: 900, expires_at: Math.floor(Date.now() / 1000) + 900, user: { id: 'u1', name: 'Admin', email: 'a@x.com', role: 'admin', status: 'online', created_at: '' } });
    }
    if (req.method === 'POST' && url === '/auth/refresh') {
      state.refreshCalls++;
      const b = await readBody(req);
      if (state.refreshFails || b.refresh_token !== state.validRefresh) return send(res, 401, { statusCode: 401, error: 'Unauthorized', message: 'Invalid or expired refresh token. Please log in again.' });
      state.counter++;
      state.validAccess = `access-${state.counter}`;
      state.validRefresh = `refresh-${state.counter}`;
      return send(res, 200, { access_token: state.validAccess, refresh_token: state.validRefresh, token_type: 'bearer', expires_in: 900, expires_at: Math.floor(Date.now() / 1000) + 900 });
    }
    if (req.method === 'POST' && url === '/auth/logout') {
      state.logoutAuth = req.headers.authorization;
      return send(res, 200, { message: 'Logged out' });
    }
    if (url === '/auth/me' || url === '/reports/summary') {
      state.meHits++;
      if (req.headers.authorization !== `Bearer ${state.validAccess}`) return send(res, 401, unauthorized);
      return send(res, 200, { id: 'u1', role: 'admin' });
    }
    send(res, 404, { statusCode: 404, error: 'Not Found', message: 'nope' });
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise<void>((r) => server.close(() => r())));

beforeEach(() => {
  mem.clear();
  Object.assign(state, { validAccess: 'access-1', validRefresh: 'refresh-1', refreshCalls: 0, meHits: 0, refreshFails: false, logoutAuth: undefined, counter: 1 });
});

const session = (over: Partial<SessionTokens> = {}): SessionTokens => ({
  access_token: 'stale-access',
  refresh_token: 'refresh-1',
  token_type: 'bearer',
  expires_in: 900,
  expires_at: Math.floor(Date.now() / 1000) + 900,
  ...over,
});

describe('ApiServices', () => {
  it('normalises backend errors to { statusCode, error, message }', async () => {
    const api = new ApiServices(baseUrl);
    const err = await api.login('a@x.com', 'wrong').catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ statusCode: 401, error: 'Unauthorized', message: 'Invalid email or password' });
  });

  it('refreshes once on 401 and retries the original request', async () => {
    const api = new ApiServices(baseUrl);
    api.startSession(session());
    await expect(api.me()).resolves.toMatchObject({ role: 'admin' });
    expect(state.refreshCalls).toBe(1);
    expect(api.getAccessToken()).toBe('access-2');
    expect(mem.get('cpm.refresh_token')).toBe('refresh-2'); // rotated refresh token is stored
  });

  it('shares ONE refresh between concurrent requests', async () => {
    const api = new ApiServices(baseUrl);
    api.startSession(session());
    const results = await Promise.all([api.me(), api.summary(), api.me()]);
    expect(results).toHaveLength(3);
    expect(state.refreshCalls).toBe(1);
  });

  it('refreshes proactively when the token is about to expire (no failed request)', async () => {
    const api = new ApiServices(baseUrl);
    api.startSession(session({ expires_at: Math.floor(Date.now() / 1000) + 5 }));
    await api.me();
    expect(state.refreshCalls).toBe(1);
    expect(state.meHits).toBe(1); // went out with the fresh token on the first try
  });

  it('ends the session cleanly when the refresh token is rejected', async () => {
    const api = new ApiServices(baseUrl);
    const expired = vi.fn();
    api.setSessionExpiredHandler(expired);
    api.startSession(session({ refresh_token: 'revoked' }));
    const err = await api.me().catch((e) => e);
    expect(err).toMatchObject({ statusCode: 401 });
    expect(expired).toHaveBeenCalledTimes(1);
    expect(api.getAccessToken()).toBeNull();
    expect(mem.size).toBe(0);
  });

  it('keeps the session when the server is merely unreachable', async () => {
    const api = new ApiServices('http://127.0.0.1:1');
    const expired = vi.fn();
    api.setSessionExpiredHandler(expired);
    api.startSession(session());
    const err = await api.me().catch((e) => e);
    expect(err).toMatchObject({ statusCode: 0, error: 'Network Error' });
    expect(expired).not.toHaveBeenCalled();
    expect(mem.get('cpm.refresh_token')).toBe('refresh-1');
  });

  it('logout revokes the session server-side and always wipes local tokens', async () => {
    const api = new ApiServices(baseUrl);
    api.startSession(session({ access_token: 'access-1' }));
    await api.logout();
    expect(state.logoutAuth).toBe('Bearer access-1');
    expect(api.getAccessToken()).toBeNull();
    expect(mem.size).toBe(0);

    const offline = new ApiServices('http://127.0.0.1:1');
    offline.startSession(session());
    await offline.logout(); // server unreachable: must not throw
    expect(offline.getAccessToken()).toBeNull();
    expect(mem.size).toBe(0);
  });
});
