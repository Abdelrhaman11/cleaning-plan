import type { FastifyRequest } from 'fastify';
import { supabaseAdmin } from '../../DB/connection';
import { PROFILE_COLUMNS, type Profile, type UserRole } from '../../DB/models';
import { env } from '../config/env';
import { AppError, forbidden, unauthorized } from '../utils/errors';
import { unwrapMaybe } from '../utils/db';

export interface AuthContext {
  userId: string;
  email: string;
  name: string;
  role: UserRole;
  /** The caller's access token (needed e.g. for logout). */
  token: string;
  profile: Profile;
}

declare module 'fastify' {
  interface FastifyRequest {
    auth: AuthContext | null;
  }
}

interface CacheEntry {
  auth: AuthContext;
  expiresAt: number;
}
const cache = new Map<string, CacheEntry>();

export function clearAuthCache(): void {
  cache.clear();
}

export function dropFromAuthCache(token: string): void {
  cache.delete(token);
}

/** Use inside handlers: returns the authenticated user or throws 401. */
export function getAuth(req: FastifyRequest): AuthContext {
  if (!req.auth) throw unauthorized();
  return req.auth;
}

/**
 * preHandler #1 - authentication.
 * Validates the Supabase access token (signature + expiry + revocation via Supabase Auth),
 * then loads the profile so the role always reflects the database.
 */
export async function authenticate(req: FastifyRequest): Promise<void> {
  const header = req.headers.authorization;
  if (!header || !/^Bearer\s+\S+/i.test(header)) throw unauthorized('Missing or malformed Authorization header');
  const token = header.replace(/^Bearer\s+/i, '').trim();

  const cached = cache.get(token);
  if (cached && cached.expiresAt > Date.now()) {
    req.auth = cached.auth;
    return;
  }

  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data.user) {
    if ((error?.status && error.status >= 500) || error?.name === 'AuthRetryableFetchError') {
      throw new AppError(503, 'Authentication service is temporarily unavailable');
    }
    throw unauthorized('Invalid or expired token');
  }

  const profile = unwrapMaybe<Profile>(
    await supabaseAdmin.from('profiles').select(PROFILE_COLUMNS).eq('id', data.user.id).maybeSingle(),
  );
  if (!profile) throw forbidden('No profile found for this account');

  const auth: AuthContext = {
    userId: profile.id,
    email: profile.email,
    name: profile.name,
    role: profile.role,
    token,
    profile,
  };
  req.auth = auth;

  if (env.AUTH_CACHE_TTL_SECONDS > 0) {
    if (cache.size > 2000) cache.clear();
    cache.set(token, { auth, expiresAt: Date.now() + env.AUTH_CACHE_TTL_SECONDS * 1000 });
  }
}
