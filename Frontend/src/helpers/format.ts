const dateTimeFmt = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const dateFmt = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });
const timeFmt = new Intl.DateTimeFormat(undefined, { timeStyle: 'short' });

export const formatDateTime = (iso: string | null | undefined): string => (iso ? dateTimeFmt.format(new Date(iso)) : '—');
export const formatTime = (iso: string | null | undefined): string => (iso ? timeFmt.format(new Date(iso)) : '—');

/** 'YYYY-MM-DD' (calendar date, no timezone shifting) -> "Dec 17, 2026" */
export function formatCalendarDate(ymd: string): string {
  const [y, m, d] = ymd.split('-').map(Number);
  return dateFmt.format(new Date(y, m - 1, d));
}

/** "08:00:00" -> "08:00" */
export const trimTime = (t: string): string => t.slice(0, 5);

export function toDateInput(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function daysAgo(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return toDateInput(d);
}

export const shortId = (id: string | null | undefined): string => (id ? id.slice(0, 8) : '—');
export const shortHash = (h: string): string => `${h.slice(0, 10)}…${h.slice(-6)}`;

export function checklistSummary(items: { done: boolean }[] | null): string {
  return items && items.length ? `${items.filter((i) => i.done).length}/${items.length}` : '—';
}

export function percent(part: number, total: number): number {
  return total > 0 ? Math.min(100, Math.round((part / total) * 100)) : 0;
}

export const floorLabel = (floor: number): string => (floor === 0 ? 'Ground' : floor < 0 ? `B${Math.abs(floor)}` : `Floor ${floor}`);
