import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env } from '../src/config/env';

const options = {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
} as const;

/**
 * Service-role client: bypasses RLS. Server-side only. Authorization is enforced
 * in src/middleware (authentication + authorization) before any service uses it.
 * Never call signIn*() on this client.
 */
export const supabaseAdmin: SupabaseClient = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, options);

/** Fresh anon client per call so user sessions never leak between requests. */
export function createAnonClient(): SupabaseClient {
  return createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, options);
}
