import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { apiServices } from './api.service';

/**
 * Supabase is used ONLY for the live scan feed (Realtime). It authenticates with the admin's access token
 * (issued by the backend) so the RLS policy "admins can read scans" applies. Only the public anon key is used here.
 */
const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();

export const isRealtimeConfigured = Boolean(url && anonKey);

let client: SupabaseClient | null = null;

function getClient(): SupabaseClient | null {
  if (!isRealtimeConfigured) return null;
  if (!client) {
    client = createClient(url!, anonKey!, {
      accessToken: async () => apiServices.getAccessToken() ?? '',
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
  }
  return client;
}

export type FeedStatus = 'disabled' | 'connecting' | 'live' | 'offline';

/** Subscribe to new scans. Returns an unsubscribe function. */
export function subscribeToScans(onInsert: () => void, onStatus: (s: FeedStatus) => void): () => void {
  const supabase = getClient();
  if (!supabase) {
    onStatus('disabled');
    return () => undefined;
  }

  onStatus('connecting');
  const channel = supabase
    .channel(`scans-feed-${Math.random().toString(36).slice(2)}`)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'scans' }, () => onInsert())
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') onStatus('live');
      else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') onStatus('offline');
    });

  // keep the realtime socket on the freshest token after every refresh
  const off = apiServices.onTokenChange((token) => {
    if (token) void supabase.realtime.setAuth(token);
  });

  return () => {
    off();
    void supabase.removeChannel(channel);
  };
}
