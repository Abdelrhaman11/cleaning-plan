export interface ChecklistItem {
  item: string;
  done: boolean;
}

export interface Scan {
  /** The client generated scan_id (UUID) - also the idempotency key. */
  id: string;
  room_id: string;
  user_id: string;
  scanned_at: string;
  synced_at: string;
  checklist: ChecklistItem[] | null;
  /** Storage object path inside the private bucket (never exposed directly; the API returns a signed URL). */
  photo_url: string | null;
}

export const SCANS_TABLE = 'scans';
