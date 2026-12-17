import type { ScheduleFrequency } from '../../../DB/models';
import { weekdayOf, zonedDateTimeToUtc } from '../../utils/time';

export type OccurrenceStatus = 'due' | 'done' | 'overdue';

/** Does a schedule produce a cleaning on this calendar day ('YYYY-MM-DD')? */
export function appliesOn(
  schedule: { frequency: ScheduleFrequency; days_of_week: number[] | null },
  dateStr: string,
): boolean {
  const weekday = weekdayOf(dateStr);
  switch (schedule.frequency) {
    case 'daily':
      return true;
    case 'weekdays':
      return weekday >= 1 && weekday <= 5;
    case 'weekly':
      return (schedule.days_of_week ?? []).includes(weekday);
    default:
      return false;
  }
}

/** The cleaning window of one occurrence as UTC instants. */
export function occurrenceWindow(
  schedule: { window_start: string; window_end: string },
  dateStr: string,
  tz: string,
): { start: Date; end: Date } {
  return {
    start: zonedDateTimeToUtc(dateStr, schedule.window_start, tz),
    end: zonedDateTimeToUtc(dateStr, schedule.window_end, tz),
  };
}

/**
 * done    - a scan of the room happened inside the window
 * overdue - the window is over and nothing was scanned inside it
 * due     - otherwise (window upcoming or running)
 */
export function resolveStatus(
  window: { start: Date; end: Date },
  scanTimes: Date[],
  now: Date,
): { status: OccurrenceStatus; completedAt: Date | null; index: number } {
  const index = scanTimes.findIndex((t) => t >= window.start && t <= window.end);
  if (index >= 0) return { status: 'done', completedAt: scanTimes[index], index };
  return { status: now > window.end ? 'overdue' : 'due', completedAt: null, index: -1 };
}

/** Returns an error message if the schedule shape is invalid, otherwise null. */
export function scheduleShapeError(s: {
  frequency: ScheduleFrequency;
  days_of_week?: number[] | null;
  window_start: string;
  window_end: string;
}): string | null {
  if (s.window_end <= s.window_start) return 'window_end must be later than window_start';
  if (s.frequency === 'weekly') {
    if (!s.days_of_week || s.days_of_week.length === 0) return 'days_of_week is required for weekly schedules';
  } else if (s.days_of_week && s.days_of_week.length > 0) {
    return 'days_of_week is only allowed for weekly schedules';
  }
  return null;
}
