import type { FastifyInstance } from 'fastify';
import { authenticate } from '../../middleware/authentication';
import { adminOnly } from '../../middleware/authorization';
import { validate } from '../../middleware/validation';
import { route } from '../../utils/route';
import * as controller from './user.controller';
import { listUsersQuery } from './user.validation';

export default async function userRouter(app: FastifyInstance): Promise<void> {
  app.get('/', { preHandler: [authenticate, adminOnly, validate({ query: listUsersQuery })] }, route(controller.listUsers));
}
