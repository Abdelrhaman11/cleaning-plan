import { supabaseAdmin } from '../../../DB/connection';
import { PROFILE_COLUMNS, type Profile } from '../../../DB/models';
import { unwrap } from '../../utils/db';
import type { ListUsersQuery } from './user.validation';

/** Staff directory for the dashboard's "assign staff" dropdown. */
export async function listUsers(filters: ListUsersQuery) {
  let query = supabaseAdmin.from('profiles').select(PROFILE_COLUMNS).order('name');
  if (filters.role) query = query.eq('role', filters.role);
  if (filters.search) {
    const term = filters.search.replace(/[%_,()]/g, ' ');
    query = query.or(`name.ilike.%${term}%,email.ilike.%${term}%`);
  }
  return unwrap<Profile[]>(await query);
}
