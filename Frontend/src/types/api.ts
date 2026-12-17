/** Types mirroring the Cleaning Plan backend responses. */
export type UserRole = 'admin' | 'staff';
export type OccurrenceStatus = 'due' | 'done' | 'overdue';
export type ScheduleFrequency = 'daily' | 'weekdays' | 'weekly';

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

export interface Summary {
  date: string;
  timezone: string;
  cleanings_today: number;
  scheduled_today: number;
  done: number;
  due: number;
  overdue: number;
  overdue_rooms: number;
  staff_on_duty: number;
  staff_online: number;
}

export interface Schedule {
  id: string;
  room_id: string;
  assigned_to: string;
  frequency: ScheduleFrequency;
  days_of_week: number[] | null;
  window_start: string;
  window_end: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Room {
  id: string;
  name: string;
  floor: number;
  qr_token: string;
  qr_payload: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  schedules: Schedule[];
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
  /** short-lived signed URL (or null) */
  photo_url: string | null;
  has_photo: boolean;
  room: { id: string; name: string; floor: number } | null;
  staff?: { id: string; name: string } | null;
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

export interface AuditEntry {
  id: number;
  scan_id: string | null;
  actor_id: string | null;
  action: string;
  created_at: string;
  prev_hash: string;
  hash: string;
  actor: { id: string; name: string } | null;
}

export interface AuditVerification {
  valid: boolean;
  checked: number;
  broken_at_id: number | null;
  reason: string | null;
  head_hash: string;
  verified_at: string;
}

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

export interface OverdueReport {
  period: { from: string; to: string; timezone: string };
  total_scheduled: number;
  total_overdue: number;
  data: Occurrence[];
}

/* ---- request payloads ---- */
export interface RoomInput {
  name: string;
  floor: number;
  is_active?: boolean;
}
export interface RoomPatch {
  name?: string;
  floor?: number;
  is_active?: boolean;
  regenerate_qr?: boolean;
}
export interface ScheduleInput {
  assigned_to: string;
  frequency: ScheduleFrequency;
  days_of_week?: number[];
  window_start: string;
  window_end: string;
}
export interface SchedulePatch {
  assigned_to?: string;
  frequency?: ScheduleFrequency;
  days_of_week?: number[] | null;
  window_start?: string;
  window_end?: string;
  is_active?: boolean;
}

export interface ScansQuery {
  page?: number;
  limit?: number;
  room_id?: string;
  user_id?: string;
  from?: string;
  to?: string;
}
export interface AuditQuery {
  page?: number;
  limit?: number;
  actor_id?: string;
  scan_id?: string;
  action?: 'scan.created' | 'scan.photo_attached';
  from?: string;
  to?: string;
}
export interface OverdueQuery {
  from?: string;
  to?: string;
  room_id?: string;
  user_id?: string;
}
export interface ProofQuery {
  from: string;
  to: string;
  room_id?: string;
  format: 'pdf' | 'csv';
}
