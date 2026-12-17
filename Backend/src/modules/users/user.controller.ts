import type { FastifyRequest } from 'fastify';
import * as service from './user.service';
import type { ListUsersQuery } from './user.validation';

export async function listUsers(req: FastifyRequest<{ Querystring: ListUsersQuery }>) {
  return service.listUsers(req.query);
}
