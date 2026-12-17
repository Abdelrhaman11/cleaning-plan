import { supabaseAdmin } from '../../../DB/connection';
import type { AuditLogEntry, AuditVerification } from '../../../DB/models';
import { env } from '../../config/env';
import { unwrap } from '../../utils/db';
import { paginationMeta } from '../../utils/schemas';
import { parseRangeBoundary } from '../../utils/time';
import type { AuditListQuery } from './audit.validation';

/** Re-computes the whole hash chain inside the database and reports the first broken link, if any. */
export async function verifyChain() {
  const [result] = unwrap<AuditVerification[]>(await supabaseAdmin.rpc('verify_audit_chain'));
  return {
    valid: result.valid,
    checked: Number(result.checked),
    broken_at_id: result.broken_at_id === null ? null : Number(result.broken_at_id),
    reason: result.reason,
    head_hash: result.head_hash,
    verified_at: new Date().toISOString(),
  };
}

export async function listAudit(q: AuditListQuery) {
  let query = supabaseAdmin
    .from('audit_log')
    .select('id,scan_id,actor_id,action,created_at,prev_hash,hash,actor:profiles(id,name)', { count: 'exact' });
  if (q.scan_id) query = query.eq('scan_id', q.scan_id);
  if (q.actor_id) query = query.eq('actor_id', q.actor_id);
  if (q.action) query = query.eq('action', q.action);
  if (q.from) query = query.gte('created_at', parseRangeBoundary(q.from, 'from', env.APP_TIMEZONE).toISOString());
  if (q.to) query = query.lt('created_at', parseRangeBoundary(q.to, 'to', env.APP_TIMEZONE).toISOString());

  const offset = (q.page - 1) * q.limit;
  const res = await query.order('id', { ascending: false }).range(offset, offset + q.limit - 1);
  const rows = unwrap<(AuditLogEntry & { actor: { id: string; name: string } | null })[]>(res as never);
  return { data: rows, pagination: paginationMeta(q.page, q.limit, res.count ?? rows.length) };
}
