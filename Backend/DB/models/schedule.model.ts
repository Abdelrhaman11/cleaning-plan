export type ScheduleFrequency = 'daily' | 'weekdays' | 'weekly';

export interface CleaningSchedule {
  id: string;
  room_id: string;
  assigned_to: string;
  frequency: ScheduleFrequency;
  /** 0 = Sunday ... 6 = Saturday. Only set when frequency = 'weekly'. */
  days_of_week: number[] | null;
  /** "HH:MM:SS" in APP_TIMEZONE */
  window_start: string;
  window_end: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export const SCHEDULES_TABLE = 'cleaning_schedules';
