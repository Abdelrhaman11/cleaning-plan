import { z } from 'zod';
import { paginationQuery, rangeQuery } from '../../utils/schemas';

export const auditListQuery = paginationQuery.merge(rangeQuery).extend({
  scan_id: z.string().uuid().optional(),
  actor_id: z.string().uuid().optional(),
  action: z.enum(['scan.created', 'scan.photo_attached']).optional(),
});

export type AuditListQuery = z.infer<typeof auditListQuery>;
