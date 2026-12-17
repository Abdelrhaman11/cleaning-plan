import { z } from 'zod';

export const listUsersQuery = z.object({
  role: z.enum(['admin', 'staff']).optional(),
  search: z.string().trim().max(100).optional(),
});

export type ListUsersQuery = z.infer<typeof listUsersQuery>;
