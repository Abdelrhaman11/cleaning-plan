export interface AuditLogEntry {
  id: number;
  scan_id: string | null;
  actor_id: string | null;
  action: string;
  created_at: string;
  prev_hash: string;
  hash: string;
}

export interface AuditVerification {
  valid: boolean;
  checked: number;
  broken_at_id: number | null;
  reason: string | null;
  head_hash: string;
}

export const AUDIT_TABLE = 'audit_log';
