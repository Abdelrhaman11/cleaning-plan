import type { Schedule, ScheduleFrequency } from '@/types/api';
import { trimTime } from './format';

export const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export const FREQUENCY_LABELS: Record<ScheduleFrequency, string> = {
  daily: 'Every day',
  weekdays: 'Weekdays (Mon–Fri)',
  weekly: 'Weekly',
};

export function describeSchedule(s: Pick<Schedule, 'frequency' | 'days_of_week' | 'window_start' | 'window_end'>): string {
  const when =
    s.frequency === 'weekly' ? (s.days_of_week ?? []).map((d) => DAY_NAMES[d]).join(', ') || 'Weekly' : FREQUENCY_LABELS[s.frequency];
  return `${when} · ${trimTime(s.window_start)}–${trimTime(s.window_end)}`;
}
