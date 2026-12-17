/** Timezone helpers (no external deps). Cleaning windows are wall-clock times in APP_TIMEZONE. */

export interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  /** 0 = Sunday ... 6 = Saturday */
  weekday: number;
}

const WEEKDAYS: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(tz: string): Intl.DateTimeFormat {
  let f = formatters.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      weekday: 'short',
    });
    formatters.set(tz, f);
  }
  return f;
}

export function getZonedParts(date: Date, tz: string): ZonedParts {
  const map: Record<string, string> = {};
  for (const p of formatterFor(tz).formatToParts(date)) map[p.type] = p.value;
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour: Number(map.hour) % 24,
    minute: Number(map.minute),
    second: Number(map.second),
    weekday: WEEKDAYS[map.weekday] ?? 0,
  };
}

function tzOffsetMs(date: Date, tz: string): number {
  const p = getZonedParts(date, tz);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - (date.getTime() - date.getUTCMilliseconds());
}

const pad = (n: number) => String(n).padStart(2, '0');

/** 'YYYY-MM-DD' of the given instant in the timezone. */
export function localDateString(date: Date, tz: string): string {
  const p = getZonedParts(date, tz);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

/** 'YYYY-MM-DD HH:mm' of the given instant in the timezone. */
export function formatLocal(date: Date, tz: string): string {
  const p = getZonedParts(date, tz);
  return `${p.year}-${pad(p.month)}-${pad(p.day)} ${pad(p.hour)}:${pad(p.minute)}`;
}

/** Convert a local wall-clock date + time ('YYYY-MM-DD', 'HH:MM[:SS]') in `tz` to a UTC instant. */
export function zonedDateTimeToUtc(dateStr: string, timeStr: string, tz: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm, ss = 0] = timeStr.split(':').map(Number);
  const naive = Date.UTC(y, m - 1, d, hh, mm, ss);
  const first = naive - tzOffsetMs(new Date(naive), tz);
  return new Date(naive - tzOffsetMs(new Date(first), tz)); // second pass handles DST edges
}

export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

export function daysBetween(fromStr: string, toStr: string): number {
  const [y1, m1, d1] = fromStr.split('-').map(Number);
  const [y2, m2, d2] = toStr.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000);
}

/** 0 = Sunday ... 6 = Saturday for a calendar date. */
export function weekdayOf(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** [local midnight, next local midnight) as UTC instants. */
export function dayBoundsUtc(dateStr: string, tz: string): { start: Date; end: Date } {
  return {
    start: zonedDateTimeToUtc(dateStr, '00:00:00', tz),
    end: zonedDateTimeToUtc(addDays(dateStr, 1), '00:00:00', tz),
  };
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

export function isDateOnly(v: string): boolean {
  return DATE_ONLY.test(v);
}

/**
 * Turn a user supplied date into a UTC instant.
 *  - 'YYYY-MM-DD': start of that local day ('from') or start of the NEXT local day ('to', exclusive end)
 *  - full ISO datetime: used as is
 */
export function parseRangeBoundary(value: string, kind: 'from' | 'to', tz: string): Date {
  if (isDateOnly(value)) {
    const day = kind === 'from' ? value : addDays(value, 1);
    return zonedDateTimeToUtc(day, '00:00:00', tz);
  }
  return new Date(value);
}
