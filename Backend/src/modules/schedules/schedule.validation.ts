import { z } from 'zod';
import { scheduleShapeError } from './schedule.logic';

const time = z
  .string()
  .trim()
  .regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, 'Time must be HH:MM or HH:MM:SS')
  .transform((t) => (t.length === 5 ? `${t}:00` : t));

const frequency = z.enum(['daily', 'weekdays', 'weekly']);
const daysOfWeek = z
  .array(z.number().int().min(0).max(6))
  .min(1)
  .max(7)
  .transform((d) => [...new Set(d)].sort((a, b) => a - b));

export const createScheduleBody = z
  .object({
    assigned_to: z.string().uuid(),
    frequency: frequency.default('daily'),
    days_of_week: daysOfWeek.optional(),
    window_start: time,
    window_end: time,
  })
  .superRefine((value, ctx) => {
    const message = scheduleShapeError(value);
    if (message) ctx.addIssue({ code: z.ZodIssueCode.custom, message });
  });

export const updateScheduleBody = z
  .object({
    assigned_to: z.string().uuid(),
    frequency,
    days_of_week: daysOfWeek.nullable(),
    window_start: time,
    window_end: time,
    is_active: z.boolean(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: 'Provide at least one field to update' });

export type CreateScheduleBody = z.infer<typeof createScheduleBody>;
export type UpdateScheduleBody = z.infer<typeof updateScheduleBody>;
