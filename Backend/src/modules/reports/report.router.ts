import type { FastifyInstance } from 'fastify';
import { authenticate } from '../../middleware/authentication';
import { adminOnly } from '../../middleware/authorization';
import { validate } from '../../middleware/validation';
import { route } from '../../utils/route';
import * as controller from './report.controller';
import { overdueQuery, proofQuery } from './report.validation';

export default async function reportRouter(app: FastifyInstance): Promise<void> {
  const admin = [authenticate, adminOnly];

  app.get('/overdue', { preHandler: [...admin, validate({ query: overdueQuery })] }, route(controller.overdue));
  app.get('/proof', { preHandler: [...admin, validate({ query: proofQuery })] }, route(controller.proof));
  app.get('/summary', { preHandler: admin }, route(controller.summary));
}
