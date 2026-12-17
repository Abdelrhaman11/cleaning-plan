import { supabaseAdmin } from '../../../DB/connection';
import type { Room, Scan } from '../../../DB/models';
import { env } from '../../config/env';
import type { AuthContext } from '../../middleware/authentication';
import { unwrap, unwrapMaybe } from '../../utils/db';
import { AppError, badRequest, conflict, forbidden, notFound, unprocessable } from '../../utils/errors';
import { paginationMeta } from '../../utils/schemas';
import { extensionFor, matchesImageSignature, PHOTO_MIME_TYPES, signedUrlsFor } from '../../utils/storage';
import { parseRangeBoundary } from '../../utils/time';
import type { CreateScanBody } from './scan.validation';

const CLOCK_SKEW_MS = 5 * 60 * 1000;

const SCAN_SELECT = 'id,room_id,user_id,scanned_at,synced_at,checklist,photo_url,room:rooms(id,name,floor)';
const SCAN_SELECT_ADMIN = `${SCAN_SELECT},staff:profiles(id,name)`;

type ScanRow = Scan & {
  room: { id: string; name: string; floor: number } | null;
  staff?: { id: string; name: string } | null;
};

/** Public shape: the storage path is replaced by a short-lived signed URL. */
function toView(row: ScanRow, urls: Map<string, string>) {
  const { photo_url, ...rest } = row;
  return { ...rest, photo_url: photo_url ? (urls.get(photo_url) ?? null) : null, has_photo: photo_url !== null };
}

async function hydrate(rows: ScanRow[]) {
  const urls = await signedUrlsFor(rows.map((r) => r.photo_url).filter((p): p is string => !!p));
  return rows.map((r) => toView(r, urls));
}

async function getScanRow(id: string, admin = false): Promise<ScanRow | null> {
  return unwrapMaybe<ScanRow>(
    await supabaseAdmin.from('scans').select(admin ? SCAN_SELECT_ADMIN : SCAN_SELECT).eq('id', id).maybeSingle(),
  );
}

// ------------------------------------------------------------ create
export interface RecordScanResult {
  duplicate: boolean;
  scan: Awaited<ReturnType<typeof hydrate>>[number];
}

/**
 * Confirm a cleaning by QR token. Idempotent on the client scan_id:
 * replaying the same scan returns the stored scan (duplicate = true) and never creates a second cleaning.
 */
export async function recordScan(userId: string, input: CreateScanBody, now = new Date()): Promise<RecordScanResult> {
  // 1) replay of an already accepted scan -> return it
  const existing = await getScanRow(input.scan_id);
  if (existing) {
    if (existing.user_id !== userId) throw conflict('scan_id is already used by another scan');
    return { duplicate: true, scan: (await hydrate([existing]))[0] };
  }

  // 2) resolve the room from the QR token
  const room = unwrapMaybe<Room>(
    await supabaseAdmin.from('rooms').select('*').eq('qr_token', input.qr_token).maybeSingle(),
  );
  if (!room) throw notFound('Unknown QR code');
  if (!room.is_active) throw unprocessable('This room is inactive');

  // 3) validate the client timestamp (offline buffer)
  let scannedAt = now;
  if (input.scanned_at) {
    scannedAt = new Date(input.scanned_at);
    if (scannedAt.getTime() > now.getTime() + CLOCK_SKEW_MS) throw badRequest('scanned_at cannot be in the future');
    if (now.getTime() - scannedAt.getTime() > env.SCAN_MAX_AGE_HOURS * 3_600_000) {
      throw unprocessable(`scanned_at is older than ${env.SCAN_MAX_AGE_HOURS} hours and can no longer be synced`);
    }
  }

  // 4) scan + audit entry in a single DB transaction (race-safe thanks to ON CONFLICT on the PK)
  const created = unwrap<{ created: boolean; scan: Scan }>(
    await supabaseAdmin.rpc('create_scan', {
      p_scan_id: input.scan_id,
      p_room_id: room.id,
      p_user_id: userId,
      p_scanned_at: scannedAt.toISOString(),
      p_checklist: input.checklist ?? null,
    }),
  );
  if (created.scan.user_id !== userId) throw conflict('scan_id is already used by another scan');

  const row = await getScanRow(input.scan_id);
  if (!row) throw new Error('Scan disappeared after creation');
  return { duplicate: !created.created, scan: (await hydrate([row]))[0] };
}

// -------------------------------------------------------------- sync
type SyncItemResult =
  | { scan_id: string; status: 'created' | 'duplicate'; scan: RecordScanResult['scan'] }
  | { scan_id: string; status: 'error'; error: { statusCode: number; error: string; message: string } };

export async function syncScans(userId: string, items: CreateScanBody[], log: { error: (o: object, m: string) => void }) {
  const results: SyncItemResult[] = [];
  for (const item of items) {
    try {
      const { duplicate, scan } = await recordScan(userId, item);
      results.push({ scan_id: item.scan_id, status: duplicate ? 'duplicate' : 'created', scan });
    } catch (err) {
      if (err instanceof AppError) {
        results.push({
          scan_id: item.scan_id,
          status: 'error',
          error: { statusCode: err.statusCode, error: err.error, message: err.message },
        });
      } else {
        log.error({ err, scan_id: item.scan_id }, 'Unexpected error while syncing scan');
        results.push({
          scan_id: item.scan_id,
          status: 'error',
          error: { statusCode: 500, error: 'Internal Server Error', message: 'Could not process this scan, retry later' },
        });
      }
    }
  }
  return {
    results,
    summary: {
      total: results.length,
      created: results.filter((r) => r.status === 'created').length,
      duplicates: results.filter((r) => r.status === 'duplicate').length,
      failed: results.filter((r) => r.status === 'error').length,
    },
  };
}

// ------------------------------------------------------------- photo
export async function attachPhoto(auth: AuthContext, scanId: string, file: { buffer: Buffer; mimetype: string }) {
  const scan = unwrapMaybe<Pick<Scan, 'id' | 'user_id' | 'room_id' | 'photo_url'>>(
    await supabaseAdmin.from('scans').select('id,user_id,room_id,photo_url').eq('id', scanId).maybeSingle(),
  );
  if (!scan) throw notFound('Scan not found');
  if (scan.user_id !== auth.userId && auth.role !== 'admin') throw forbidden('You can only upload photos for your own scans');

  if (!scan.photo_url) {
    if (!(PHOTO_MIME_TYPES as readonly string[]).includes(file.mimetype)) {
      throw new AppError(415, 'Only JPEG, PNG or WebP images are allowed');
    }
    if (!matchesImageSignature(file.buffer, file.mimetype)) throw badRequest('The file content is not a valid image');

    const path = `${scan.room_id}/${scan.id}.${extensionFor(file.mimetype)}`;
    const upload = await supabaseAdmin.storage
      .from(env.STORAGE_BUCKET)
      .upload(path, file.buffer, { contentType: file.mimetype, upsert: false });
    // "already exists" = an earlier attempt uploaded the file but the DB update did not finish: just continue.
    if (upload.error && !/already exists|duplicate/i.test(upload.error.message)) {
      throw new AppError(502, 'Could not store the photo, please retry');
    }

    unwrap(await supabaseAdmin.rpc('attach_scan_photo', { p_scan_id: scan.id, p_actor: auth.userId, p_path: path }));
  }

  const row = await getScanRow(scan.id);
  if (!row) throw notFound('Scan not found');
  return { already_uploaded: !!scan.photo_url, scan: (await hydrate([row]))[0] };
}

// -------------------------------------------------------------- list
export interface ListScansInput {
  userId?: string;
  roomId?: string;
  from?: string;
  to?: string;
  page: number;
  limit: number;
  admin?: boolean;
}

export async function listScans(input: ListScansInput) {
  let query = supabaseAdmin
    .from('scans')
    .select(input.admin ? SCAN_SELECT_ADMIN : SCAN_SELECT, { count: 'exact' });

  if (input.userId) query = query.eq('user_id', input.userId);
  if (input.roomId) query = query.eq('room_id', input.roomId);
  if (input.from) query = query.gte('scanned_at', parseRangeBoundary(input.from, 'from', env.APP_TIMEZONE).toISOString());
  if (input.to) query = query.lt('scanned_at', parseRangeBoundary(input.to, 'to', env.APP_TIMEZONE).toISOString());

  const offset = (input.page - 1) * input.limit;
  const res = await query.order('scanned_at', { ascending: false }).order('id').range(offset, offset + input.limit - 1);
  const rows = unwrap<ScanRow[]>(res as never);

  return {
    data: await hydrate(rows),
    pagination: paginationMeta(input.page, input.limit, res.count ?? rows.length),
  };
}
