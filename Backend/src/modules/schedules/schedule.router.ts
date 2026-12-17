import type { FastifyInstance } from 'fastify';
import { authenticate } from '../../middleware/authentication';
import { adminOnly } from '../../middleware/authorization';
import { validate } from '../../middleware/validation';
import { idParams } from '../../utils/schemas';
import { route } from '../../utils/route';
import * as controller from './schedule.controller';
import { createScheduleBody, updateScheduleBody } from './schedule.validation';

/** Registered without a prefix: it owns /rooms/:id/schedules and /schedules/:id. */
export default async function scheduleRouter(app: FastifyInstance): Promise<void> {
  app.post(
    '/rooms/:id/schedules',
    { preHandler: [authenticate, adminOnly, validate({ params: idParams, body: createScheduleBody })] },
    route(controller.createSchedule),
  );
  app.get(
    '/rooms/:id/schedules',
    { preHandler: [authenticate, adminOnly, validate({ params: idParams })] },
    route(controller.listRoomSchedules),
  );
  app.patch(
    '/schedules/:id',
    { preHandler: [authenticate, adminOnly, validate({ params: idParams, body: updateScheduleBody })] },
    route(controller.updateSchedule),
  );
}
