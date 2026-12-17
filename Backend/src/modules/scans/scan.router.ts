import type { FastifyInstance } from 'fastify';
import { authenticate } from '../../middleware/authentication';
import { adminOnly, anyRole } from '../../middleware/authorization';
import { validate } from '../../middleware/validation';
import { route } from '../../utils/route';
import * as controller from './scan.controller';
import { adminScansQuery, createScanBody, myScansQuery, scanIdParams, syncScansBody } from './scan.validation';

export default async function scanRouter(app: FastifyInstance): Promise<void> {
  app.post(
    '/',
    { preHandler: [authenticate, anyRole, validate({ body: createScanBody })] },
    route(controller.createScan),
  );
  app.post(
    '/sync',
    { preHandler: [authenticate, anyRole, validate({ body: syncScansBody })] },
    route(controller.syncScans),
  );
  app.get('/my', { preHandler: [authenticate, anyRole, validate({ query: myScansQuery })] }, route(controller.myScans));
  app.post(
    '/:id/photo',
    { preHandler: [authenticate, anyRole, validate({ params: scanIdParams })] },
    route(controller.uploadPhoto),
  );

  // Admin: GET /scans (all scans, filter by room / staff / period)
  app.get('/', { preHandler: [authenticate, adminOnly, validate({ query: adminScansQuery })] }, route(controller.allScans));
}
