import { createHash } from 'node:crypto';
import { supabaseAdmin } from '../connection';
import { env } from '../../src/config/env';
import { appliesOn } from '../../src/modules/schedules/schedule.logic';
import { generateQrToken } from '../../src/utils/qr';
import { addDays, localDateString, zonedDateTimeToUtc } from '../../src/utils/time';

/**
 * Idempotent seed: safe to run many times.
 *  - 1 admin + 3 staff (confirmed accounts)
 *  - 8 rooms on 3 floors with schedules
 *  - 2 days of history (some cleanings intentionally missed -> overdue report) + a couple of scans today
 *  - every seeded scan goes through create_scan(), so the audit hash chain is populated and verifiable
 */
const ADMIN = {
  email: (process.env.SEED_ADMIN_EMAIL ?? 'admin@example.com').toLowerCase(),
  password: process.env.SEED_ADMIN_PASSWORD ?? 'Admin#12345',
  name: 'Admin User',
  role: 'admin' as const,
};
const STAFF_PASSWORD = process.env.SEED_STAFF_PASSWORD ?? 'Staff#12345';
const STAFF = [
  { email: 'sara.staff@example.com', name: 'Sara Ahmed' },
  { email: 'omar.staff@example.com', name: 'Omar Hassan' },
  { email: 'laila.staff@example.com', name: 'Laila Mostafa' },
].map((s) => ({ ...s, password: STAFF_PASSWORD, role: 'staff' as const }));

const ROOMS = [
  { name: 'Lobby', floor: 1 },
  { name: 'Reception', floor: 1 },
  { name: 'Restroom A', floor: 1 },
  { name: 'Meeting Room 201', floor: 2 },
  { name: 'Open Office', floor: 2 },
  { name: 'Kitchen', floor: 2 },
  { name: 'Server Room', floor: 3 },
  { name: 'Executive Suite', floor: 3 },
];

const WINDOWS = [
  ['06:00:00', '09:00:00'],
  ['09:00:00', '12:00:00'],
  ['12:00:00', '15:00:00'],
  ['15:00:00', '18:00:00'],
  ['00:00:00', '23:59:00'], // always open: handy for demos at any hour
];

const uuidFrom = (seed: string): string => {
  const h = createHash('sha1').update(seed).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
};

function fail(step: string, error: { message: string } | null): void {
  if (error) throw new Error(`${step}: ${error.message}`);
}

async function ensureUser(u: { email: string; password: string; name: string; role: 'admin' | 'staff' }): Promise<string> {
  const existing = await supabaseAdmin.from('profiles').select('id').eq('email', u.email).maybeSingle();
  fail('lookup user', existing.error);
  if (existing.data) return existing.data.id as string;

  const created = await supabaseAdmin.auth.admin.createUser({
    email: u.email,
    password: u.password,
    email_confirm: true,
    user_metadata: { name: u.name },
    app_metadata: { role: u.role },
  });
  if (created.error || !created.data.user) throw new Error(`create user ${u.email}: ${created.error?.message}`);
  return created.data.user.id;
}

async function main(): Promise<void> {
  const tz = env.APP_TIMEZONE;
  const now = new Date();
  const today = localDateString(now, tz);

  console.log('Seeding users...');
  await ensureUser(ADMIN);
  const staffIds: string[] = [];
  for (const s of STAFF) staffIds.push(await ensureUser(s));

  console.log('Seeding rooms...');
  const rooms: { id: string; name: string; floor: number }[] = [];
  for (const r of ROOMS) {
    const found = await supabaseAdmin.from('rooms').select('id,name,floor').eq('name', r.name).eq('floor', r.floor).maybeSingle();
    fail('lookup room', found.error);
    if (found.data) {
      rooms.push(found.data);
      continue;
    }
    const inserted = await supabaseAdmin.from('rooms').insert({ ...r, qr_token: generateQrToken() }).select('id,name,floor').single();
    fail('insert room', inserted.error);
    rooms.push(inserted.data as { id: string; name: string; floor: number });
  }

  console.log('Seeding schedules...');
  type Sched = { id: string; room_id: string; assigned_to: string; frequency: 'daily' | 'weekdays'; days_of_week: null; window_start: string; window_end: string };
  const schedules = new Map<string, Sched>();
  const threeDaysAgo = new Date(now.getTime() - 3 * 86_400_000).toISOString();
  for (const [i, room] of rooms.entries()) {
    const existing = await supabaseAdmin.from('cleaning_schedules').select('*').eq('room_id', room.id).eq('is_active', true).limit(1);
    fail('lookup schedule', existing.error);
    if (existing.data && existing.data.length > 0) {
      schedules.set(room.id, existing.data[0] as Sched);
      continue;
    }
    const [start, end] = WINDOWS[i % WINDOWS.length];
    const inserted = await supabaseAdmin
      .from('cleaning_schedules')
      .insert({
        room_id: room.id,
        assigned_to: staffIds[i % staffIds.length],
        frequency: i === rooms.length - 1 ? 'weekdays' : 'daily',
        window_start: start,
        window_end: end,
        created_at: threeDaysAgo,
      })
      .select('*')
      .single();
    fail('insert schedule', inserted.error);
    schedules.set(room.id, inserted.data as Sched);
  }

  console.log('Seeding scans (audit chain)...');
  let created = 0;
  const addScan = async (seed: string, roomId: string, userId: string, at: Date, checklist: unknown) => {
    const res = await supabaseAdmin.rpc('create_scan', {
      p_scan_id: uuidFrom(seed),
      p_room_id: roomId,
      p_user_id: userId,
      p_scanned_at: at.toISOString(),
      p_checklist: checklist,
    });
    fail('create_scan', res.error);
    if ((res.data as { created: boolean }).created) created += 1;
  };
  const checklist = [
    { item: 'Floors cleaned', done: true },
    { item: 'Trash emptied', done: true },
    { item: 'Surfaces disinfected', done: true },
  ];

  for (const [i, room] of rooms.entries()) {
    const s = schedules.get(room.id)!;
    for (const back of [2, 1]) {
      const day = addDays(today, -back);
      if (!appliesOn(s, day) || (i + back) % 3 === 0) continue; // every third one is deliberately missed
      const start = zonedDateTimeToUtc(day, s.window_start, tz);
      await addScan(`seed-${room.id}-${day}`, room.id, s.assigned_to, new Date(start.getTime() + 15 * 60_000), checklist);
    }
    if (s.window_start === '00:00:00' && s.window_end === '23:59:00' && i % 2 === 0) {
      await addScan(`seed-${room.id}-${today}`, room.id, s.assigned_to, new Date(now.getTime() - 5 * 60_000), checklist);
    }
  }

  console.log(`\nDone. ${rooms.length} rooms, ${created} new scans.\n`);
  console.log('Accounts (email / password):');
  console.log(`  admin : ${ADMIN.email} / ${ADMIN.password}`);
  for (const s of STAFF) console.log(`  staff : ${s.email} / ${s.password}`);
}

main().catch((err) => {
  console.error('Seed failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
