import { z } from 'zod';

const name = z.string().trim().min(1, 'Name is required').max(100);
const floor = z.number().int().min(-5).max(200);

export const createRoomBody = z.object({
  name,
  floor,
  is_active: z.boolean().default(true),
});

export const updateRoomBody = z
  .object({
    name,
    floor,
    is_active: z.boolean(),
    /** true => issue a brand new QR token (the old printed QR stops working) */
    regenerate_qr: z.boolean(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: 'Provide at least one field to update' });

export const listRoomsQuery = z.object({
  floor: z.coerce.number().int().optional(),
  is_active: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  search: z.string().trim().max(100).optional(),
});

export const qrQuery = z.object({
  format: z.enum(['png', 'svg']).default('png'),
});

export type CreateRoomBody = z.infer<typeof createRoomBody>;
export type UpdateRoomBody = z.infer<typeof updateRoomBody>;
export type ListRoomsQuery = z.infer<typeof listRoomsQuery>;
export type QrQuery = z.infer<typeof qrQuery>;
