import { supabaseAdmin } from '../../../DB/connection';
import type { AuditVerification } from '../../../DB/models';
import { env } from '../../config/env';
import { unwrap, unwrapMaybe } from '../../utils/db';
import { badRequest, notFound } from '../../utils/errors';
import { buildProofCsv, buildProofPdf, type ProofRow } from '../../utils/exporters';
import { addDays, dayBoundsUtc, formatLocal, parseRangeBoundary } from '../../utils/time';
import { listOccurrences, todayString } from '../schedules/schedule.service';
import type { OverdueQuery, ProofQuery } from './report.validation';

const MAX_PROOF_ROWS = 5000;

/** Overdue / missed cleanings per schedule for a period (default: last 7 days incl. today). */
export async function overdueReport(q: OverdueQuery) {
  const now = new Date();
  const today = todayString(now);
  const to = q.to ? localDay(q.to) : today;
  const from = q.from ? localDay(q.from) : addDays(to, -6);

  const occurrences = await listOccurrences({ from, to, roomId: q.room_id, assignedTo: q.user_id, now });
  const overdue = occurrences.filter((o) => o.status === 'overdue');

  return {
    period: { from, to, timezone: env.APP_TIMEZONE },
    total_scheduled: occurrences.length,
    total_overdue: overdue.length,
    data: overdue.sort((a, b) => b.date.localeCompare(a.date) || a.window_start.localeCompare(b.window_start)),
  };
}

/** KPI cards for the dashboard. */
export async function summary() {
  const now = new Date();
  const today = todayString(now);
  const { start, end } = dayBoundsUtc(today, env.APP_TIMEZONE);

  const [occurrences, cleanings, online] = await Promise.all([
    listOccurrences({ from: today, to: today, now }),
    supabaseAdmin
      .from('scans')
      .select('id', { count: 'exact', head: true })
      .gte('scanned_at', start.toISOString())
      .lt('scanned_at', end.toISOString()),
    supabaseAdmin.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'staff').eq('status', 'online'),
  ]);
  if (cleanings.error) throw new Error(`Database error: ${cleanings.error.message}`);
  if (online.error) throw new Error(`Database error: ${online.error.message}`);

  const overdue = occurrences.filter((o) => o.status === 'overdue');
  return {
    date: today,
    timezone: env.APP_TIMEZONE,
    cleanings_today: cleanings.count ?? 0,
    scheduled_today: occurrences.length,
    done: occurrences.filter((o) => o.status === 'done').length,
    due: occurrences.filter((o) => o.status === 'due').length,
    overdue: overdue.length,
    overdue_rooms: new Set(overdue.map((o) => o.room_id)).size,
    staff_on_duty: new Set(occurrences.map((o) => o.assigned_to)).size,
    staff_online: online.count ?? 0,
  };
}

/** Proof export for a period (and optionally one room) as PDF or CSV. */
export async function proofExport(q: ProofQuery) {
  const tz = env.APP_TIMEZONE;
  const from = parseRangeBoundary(q.from, 'from', tz);
  const to = parseRangeBoundary(q.to, 'to', tz);
  if (from >= to) throw badRequest('"from" must be before "to"');

  let roomLabel = 'All rooms';
  if (q.room_id) {
    const room = unwrapMaybe<{ name: string; floor: number }>(
      await supabaseAdmin.from('rooms').select('name,floor').eq('id', q.room_id).maybeSingle(),
    );
    if (!room) throw notFound('Room not found');
    roomLabel = `${room.name} (floor ${room.floor})`;
  }

  const rows = unwrap<ProofRow[]>(
    await supabaseAdmin.rpc('get_proof_rows', {
      p_room_id: q.room_id ?? null,
      p_from: from.toISOString(),
      p_to: to.toISOString(),
      p_limit: MAX_PROOF_ROWS + 1,
    }),
  );
  if (rows.length > MAX_PROOF_ROWS) {
    throw badRequest(`Too many records (more than ${MAX_PROOF_ROWS}). Narrow the period or select a room.`);
  }

  const verification = unwrap<AuditVerification[]>(await supabaseAdmin.rpc('verify_audit_chain'))[0];
  const stamp = `${q.from.slice(0, 10)}_${q.to.slice(0, 10)}`;

  if (q.format === 'csv') {
    return {
      contentType: 'text/csv; charset=utf-8',
      filename: `proof-${stamp}.csv`,
      body: Buffer.from(buildProofCsv(rows, tz), 'utf8'),
    };
  }

  const body = await buildProofPdf({
    tz,
    roomLabel,
    periodLabel: `${formatLocal(from, tz)} to ${formatLocal(to, tz)}`,
    chain: { valid: verification.valid, checked: Number(verification.checked), head_hash: verification.head_hash },
    rows,
  });
  return { contentType: 'application/pdf', filename: `proof-${stamp}.pdf`, body };
}

/** 'YYYY-MM-DD' stays as is; an ISO date-time is converted to its local day. */
function localDay(value: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : todayString(new Date(value));
}
