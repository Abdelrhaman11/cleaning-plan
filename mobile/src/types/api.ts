/** Types mirroring the Cleaning Plan backend (same shapes the admin dashboard uses). */
export type UserRole = 'admin' | 'staff';
export type OccurrenceStatus = 'due' | 'done' | 'overdue';

export interface ErrorBody {
  statusCode: number;
  error: string;
  message: string;
}

export interface Profile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: 'online' | 'offline';
  created_at: string;
}

export interface SessionTokens {
  access_token: string;
  refresh_token: string;
  token_type: 'bearer';
  expires_in: number;
  /** epoch seconds */
  expires_at: number;
}

export interface LoginResponse extends SessionTokens {
  user: Profile;
}

export interface RegisterResponse {
  user: { id: string; name: string; email: string; role: 'staff' };
  email_confirmation_required: boolean;
  message: string;
  session: SessionTokens | null;
}

export interface MessageResponse {
  message: string;
}

/** GET /rooms/my item */
export interface TodayRoom {
  schedule_id: string;
  room_id: string;
  name: string;
  floor: number;
  date: string;
  window_start: string;
  window_end: string;
  window_start_at: string;
  window_end_at: string;
  status: OccurrenceStatus;
  completed_at: string | null;
  scan_id: string | null;
}

export interface ChecklistItem {
  item: string;
  done: boolean;
}

export interface ScanView {
  id: string;
  room_id: string;
  user_id: string;
  scanned_at: string;
  synced_at: string;
  checklist: ChecklistItem[] | null;
  photo_url: string | null;
  has_photo: boolean;
  room: { id: string; name: string; floor: number } | null;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
}

export interface Paginated<T> {
  data: T[];
  pagination: Pagination;
}

/** POST /scans body (also the item type of POST /scans/sync) */
export interface ScanPayload {
  scan_id: string;
  qr_token: string;
  scanned_at?: string;
  checklist?: ChecklistItem[];
}

export interface CreateScanResponse {
  duplicate: boolean;
  scan: ScanView;
}

export type SyncItemResult =
  | { scan_id: string; status: 'created' | 'duplicate'; scan: ScanView }
  | { scan_id: string; status: 'error'; error: ErrorBody };

export interface SyncResponse {
  results: SyncItemResult[];
  summary: { total: number; created: number; duplicates: number; failed: number };
}

export interface PhotoResponse {
  already_uploaded: boolean;
  scan: ScanView;
}

export interface PhotoFile {
  uri: string;
  name: string;
  type: 'image/jpeg' | 'image/png' | 'image/webp';
}
