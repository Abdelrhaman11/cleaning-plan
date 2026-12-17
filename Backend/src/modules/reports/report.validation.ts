import { z } from 'zod';
import { dateInput, rangeQuery } from '../../utils/schemas';

export const overdueQuery = rangeQuery.extend({
  room_id: z.string().uuid().optional(),
  user_id: z.string().uuid().optional(),
});

export const proofQuery = z.object({
  from: dateInput,
  to: dateInput,
  room_id: z.string().uuid().optional(),
  format: z.enum(['pdf', 'csv']).default('pdf'),
});

export type OverdueQuery = z.infer<typeof overdueQuery>;
export type ProofQuery = z.infer<typeof proofQuery>;
