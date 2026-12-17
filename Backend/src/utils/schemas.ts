import { z } from 'zod';

export const uuidSchema = z.string().uuid();
export const idParams = z.object({ id: uuidSchema });

export const paginationQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

/** 'YYYY-MM-DD' (interpreted in APP_TIMEZONE) or a full ISO date-time. */
export const dateInput = z
  .string()
  .trim()
  .refine((v) => /^\d{4}-\d{2}-\d{2}(T.*)?$/.test(v) && !Number.isNaN(Date.parse(v)), {
    message: 'Must be YYYY-MM-DD or an ISO 8601 date-time',
  });

export const rangeQuery = z.object({
  from: dateInput.optional(),
  to: dateInput.optional(),
});

export function paginationMeta(page: number, limit: number, total: number) {
  return { page, limit, total, total_pages: Math.max(1, Math.ceil(total / limit)) };
}
