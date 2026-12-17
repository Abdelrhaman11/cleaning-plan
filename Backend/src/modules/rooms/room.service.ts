import { supabaseAdmin } from '../../../DB/connection';
import type { Room } from '../../../DB/models';
import { unwrap, unwrapMaybe } from '../../utils/db';
import { notFound } from '../../utils/errors';
import { buildQrPayload, generateQrToken, renderQrPng, renderQrSvg } from '../../utils/qr';
import { listOccurrences, todayString } from '../schedules/schedule.service';
import type { CreateRoomBody, ListRoomsQuery, UpdateRoomBody } from './room.validation';

const withPayload = <T extends Room>(room: T) => ({ ...room, qr_payload: buildQrPayload(room.qr_token) });

export async function createRoom(input: CreateRoomBody) {
  const room = unwrap<Room>(
    await supabaseAdmin
      .from('rooms')
      .insert({ name: input.name, floor: input.floor, is_active: input.is_active, qr_token: generateQrToken() })
      .select('*')
      .single(),
  );
  return withPayload(room);
}

export async function listRooms(filters: ListRoomsQuery) {
  let query = supabaseAdmin.from('rooms').select('*, schedules:cleaning_schedules(*)').order('floor').order('name');
  if (filters.floor !== undefined) query = query.eq('floor', filters.floor);
  if (filters.is_active !== undefined) query = query.eq('is_active', filters.is_active);
  if (filters.search) query = query.ilike('name', `%${filters.search.replace(/[%_,()]/g, ' ')}%`);

  const rooms = unwrap<(Room & { schedules: unknown[] })[]>(await query);
  return rooms.map(withPayload);
}

export async function updateRoom(id: string, input: UpdateRoomBody) {
  const { regenerate_qr, ...fields } = input;
  const update: Record<string, unknown> = { ...fields };
  if (regenerate_qr) update.qr_token = generateQrToken();

  const room = unwrapMaybe<Room>(await supabaseAdmin.from('rooms').update(update).eq('id', id).select('*').maybeSingle());
  if (!room) throw notFound('Room not found');
  return withPayload(room);
}

export async function renderRoomQr(id: string, format: 'png' | 'svg') {
  const room = unwrapMaybe<Room>(await supabaseAdmin.from('rooms').select('*').eq('id', id).maybeSingle());
  if (!room) throw notFound('Room not found');
  return format === 'svg'
    ? { contentType: 'image/svg+xml; charset=utf-8', body: await renderQrSvg(room.qr_token), room }
    : { contentType: 'image/png', body: await renderQrPng(room.qr_token), room };
}

/** Rooms assigned to this staff member with today's due / done / overdue status. (No QR token is ever returned.) */
export async function listMyRooms(userId: string) {
  const now = new Date();
  const occurrences = await listOccurrences({ from: todayString(now), to: todayString(now), assignedTo: userId, now });
  return occurrences.map((o) => ({
    schedule_id: o.schedule_id,
    room_id: o.room_id,
    name: o.room_name,
    floor: o.floor,
    date: o.date,
    window_start: o.window_start,
    window_end: o.window_end,
    window_start_at: o.window_start_at,
    window_end_at: o.window_end_at,
    status: o.status,
    completed_at: o.completed_at,
    scan_id: o.scan_id,
  }));
}
