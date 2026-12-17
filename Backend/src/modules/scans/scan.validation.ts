import { z } from 'zod';
import { qrTokenSchema, } from '../../utils/qr';
import { paginationQuery, rangeQuery } from '../../utils/schemas';

const checklist = z
  .array(z.object({ item: z.string().trim().min(1).max(200), done: z.boolean() }))
  .max(50);

export const createScanBody = z.object({
  /** Client generated UUID - the idempotency key. */
  scan_id: z.string().uuid(),
  qr_token: qrTokenSchema,
  /** When the scan really happened on the device (offline queue). Defaults to server time. */
  scanned_at: z.string().datetime({ offset: true }).optional(),
  checklist: checklist.optional(),
});

export const syncScansBody = z.object({
  scans: z.array(createScanBody).min(1, 'At least one scan is required').max(100, 'At most 100 scans per batch'),
});

export const myScansQuery = paginationQuery.merge(rangeQuery);

export const adminScansQuery = paginationQuery.merge(rangeQuery).extend({
  room_id: z.string().uuid().optional(),
  user_id: z.string().uuid().optional(),
});

export const scanIdParams = z.object({ id: z.string().uuid() });

export type CreateScanBody = z.infer<typeof createScanBody>;
export type SyncScansBody = z.infer<typeof syncScansBody>;
export type MyScansQuery = z.infer<typeof myScansQuery>;
export type AdminScansQuery = z.infer<typeof adminScansQuery>;
