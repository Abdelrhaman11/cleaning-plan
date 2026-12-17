import type { FastifyInstance } from 'fastify';
import { authenticate } from '../../middleware/authentication';
import { adminOnly } from '../../middleware/authorization';
import { validate } from '../../middleware/validation';
import { route } from '../../utils/route';
import * as controller from './audit.controller';
import { auditListQuery } from './audit.validation';

export default async function auditRouter(app: FastifyInstance): Promise<void> {
  app.get('/verify', { preHandler: [authenticate, adminOnly] }, route(controller.verify));
  app.get('/', { preHandler: [authenticate, adminOnly, validate({ query: auditListQuery })] }, route(controller.list));
}
