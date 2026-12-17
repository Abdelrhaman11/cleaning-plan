import { supabaseAdmin } from '../../../DB/connection';
import type { CleaningSchedule } from '../../../DB/models';
import { env } from '../../config/env';
import { fetchAllPages, unwrap, unwrapMaybe } from '../../utils/db';
import { badRequest, notFound } from '../../utils/errors';
import { addDays, dayBoundsUtc, daysBetween, localDateString } from '../../utils/time';
import { appliesOn, occurrenceWindow, resolveStatus, scheduleShapeError, type OccurrenceStatus } from './schedule.logic';
import type { CreateScheduleBody, UpdateScheduleBody } from './schedule.validation';

const MAX_RANGE_DAYS = 62;

// ---------------------------------------------------------------- CRUD
export async function createSchedule(roomId: string, input: CreateScheduleBody): Promise<CleaningSchedule> {
  const room = unwrapMaybe(await supabaseAdmin.from('rooms').select('id').eq('id', roomId).maybeSingle());
  if (!room) throw notFound('Room not found');
  await assertAssignee(input.assigned_to);

  return unwrap<CleaningSchedule>(
    await supabaseAdmin
      .from('cleaning_schedules')
      .insert({
        room_id: roomId,
        assigned_to: input.assigned_to,
        frequency: input.frequency,
        days_of_week: input.frequency === 'weekly' ? input.days_of_week : null,
        window_start: input.window_start,
        window_end: input.window_end,
      })
      .select('*')
      .single(),
  );
}

export async function listRoomSchedules(roomId: string): Promise<CleaningSchedule[]> {
  const room = unwrapMaybe(await supabaseAdmin.from('rooms').select('id').eq('id', roomId).maybeSingle());
  if (!room) throw notFound('Room not found');
  return unwrap<CleaningSchedule[]>(
    await supabaseAdmin
      .from('cleaning_schedules')
      .select('*, staff:profiles(id,name,email)')
      .eq('room_id', roomId)
      .order('window_start'),
  );
}

export async function updateSchedule(id: string, patch: UpdateScheduleBody): Promise<CleaningSchedule> {
  const existing = unwrapMaybe<CleaningSchedule>(
    await supabaseAdmin.from('cleaning_schedules').select('*').eq('id', id).maybeSingle(),
  );
  if (!existing) throw notFound('Schedule not found');

  const merged = { ...existing, ...patch };
  if (patch.frequency && patch.frequency !== 'weekly' && patch.days_of_week === undefined) merged.days_of_week = null;
  const shapeError = scheduleShapeError(merged);
  if (shapeError) throw badRequest(shapeError);
  if (patch.assigned_to) await assertAssignee(patch.assigned_to);

  const update: Record<string, unknown> = { ...patch };
  update.days_of_week = merged.frequency === 'weekly' ? merged.days_of_week : null;

  return unwrap<CleaningSchedule>(
    await supabaseAdmin.from('cleaning_schedules').update(update).eq('id', id).select('*').single(),
  );
}

async function assertAssignee(userId: string): Promise<void> {
  const profile = unwrapMaybe(await supabaseAdmin.from('profiles').select('id').eq('id', userId).maybeSingle());
  if (!profile) throw badRequest('assigned_to does not reference an existing user');
}

// ------------------------------------------------------ occurrences
export interface Occurrence {
  schedule_id: string;
  room_id: string;
  room_name: string;
  floor: number;
  assigned_to: string;
  staff_name: string | null;
  date: string;
  window_start: string;
  window_end: string;
  window_start_at: string;
  window_end_at: string;
  status: OccurrenceStatus;
  completed_at: string | null;
  scan_id: string | null;
}

interface ScheduleWithRefs extends CleaningSchedule {
  room: { id: string; name: string; floor: number; is_active: boolean } | null;
  staff: { id: string; name: string } | null;
}

export interface ListOccurrencesInput {
  /** inclusive, 'YYYY-MM-DD' in APP_TIMEZONE */
  from: string;
  to: string;
  assignedTo?: string;
  roomId?: string;
  now?: Date;
}

/**
 * Expands active schedules into dated occurrences and resolves each one to due / done / overdue.
 * Single source of truth for: GET /rooms/my, GET /reports/overdue and GET /reports/summary.
 * A schedule only produces occurrences whose window ends after the schedule was created
 * (a brand new schedule never reports retroactive "overdue").
 */
export async function listOccurrences(input: ListOccurrencesInput): Promise<Occurrence[]> {
  const tz = env.APP_TIMEZONE;
  const now = input.now ?? new Date();

  const span = daysBetween(input.from, input.to);
  if (span < 0) throw badRequest('"from" must not be after "to"');
  if (span > MAX_RANGE_DAYS) throw badRequest(`The period cannot exceed ${MAX_RANGE_DAYS} days`);

  let query = supabaseAdmin
    .from('cleaning_schedules')
    .select('*, room:rooms(id,name,floor,is_active), staff:profiles(id,name)')
    .eq('is_active', true);
  if (input.assignedTo) query = query.eq('assigned_to', input.assignedTo);
  if (input.roomId) query = query.eq('room_id', input.roomId);

  const schedules = unwrap<ScheduleWithRefs[]>(await query).filter((s) => s.room?.is_active);
  if (schedules.length === 0) return [];

  const rangeStart = dayBoundsUtc(input.from, tz).start;
  const rangeEnd = dayBoundsUtc(input.to, tz).end;
  const roomIds = [...new Set(schedules.map((s) => s.room_id))];

  const scanRows = await fetchAllPages<{ id: string; room_id: string; scanned_at: string }>((from, to) => {
    let q = supabaseAdmin
      .from('scans')
      .select('id,room_id,scanned_at')
      .gte('scanned_at', rangeStart.toISOString())
      .lt('scanned_at', rangeEnd.toISOString());
    if (roomIds.length <= 100) q = q.in('room_id', roomIds);
    return q.order('scanned_at').order('id').range(from, to);
  });

  const scansByRoom = new Map<string, { id: string; at: Date }[]>();
  for (const row of scanRows) {
    const list = scansByRoom.get(row.room_id) ?? [];
    list.push({ id: row.id, at: new Date(row.scanned_at) });
    scansByRoom.set(row.room_id, list);
  }

  const out: Occurrence[] = [];
  for (let date = input.from; date <= input.to; date = addDays(date, 1)) {
    for (const s of schedules) {
      if (!appliesOn(s, date)) continue;
      const window = occurrenceWindow(s, date, tz);
      if (window.end < new Date(s.created_at)) continue;

      const roomScans = scansByRoom.get(s.room_id) ?? [];
      const { status, index } = resolveStatus(window, roomScans.map((x) => x.at), now);
      const hit = index >= 0 ? roomScans[index] : null;

      out.push({
        schedule_id: s.id,
        room_id: s.room_id,
        room_name: s.room!.name,
        floor: s.room!.floor,
        assigned_to: s.assigned_to,
        staff_name: s.staff?.name ?? null,
        date,
        window_start: s.window_start.slice(0, 5),
        window_end: s.window_end.slice(0, 5),
        window_start_at: window.start.toISOString(),
        window_end_at: window.end.toISOString(),
        status,
        completed_at: hit ? hit.at.toISOString() : null,
        scan_id: hit ? hit.id : null,
      });
    }
  }

  return out.sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      a.window_start.localeCompare(b.window_start) ||
      a.room_name.localeCompare(b.room_name),
  );
}

export const todayString = (now = new Date()): string => localDateString(now, env.APP_TIMEZONE);
