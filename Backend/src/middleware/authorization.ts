import type { FastifyRequest } from 'fastify';
import type { UserRole } from '../../DB/models';
import { forbidden } from '../utils/errors';
import { getAuth } from './authentication';

/** preHandler #2 - role based access control. Must run after `authenticate`. */
export const requireRole =
  (...roles: UserRole[]) =>
  async (req: FastifyRequest): Promise<void> => {
    const { role } = getAuth(req);
    if (!roles.includes(role)) throw forbidden('You do not have permission to access this resource');
  };

export const adminOnly = requireRole('admin');
export const staffOnly = requireRole('staff');
export const anyRole = requireRole('admin', 'staff');
