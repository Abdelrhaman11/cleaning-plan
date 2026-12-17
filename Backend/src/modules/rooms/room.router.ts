import type { FastifyInstance } from 'fastify';
import { authenticate } from '../../middleware/authentication';
import { adminOnly, anyRole } from '../../middleware/authorization';
import { validate } from '../../middleware/validation';
import { idParams } from '../../utils/schemas';
import { route } from '../../utils/route';
import * as controller from './room.controller';
import { createRoomBody, listRoomsQuery, qrQuery, updateRoomBody } from './room.validation';

export default async function roomRouter(app: FastifyInstance): Promise<void> {
  // NOTE: '/my' is a static segment, Fastify matches it before '/:id' routes.
  app.get('/my', { preHandler: [authenticate, anyRole] }, route(controller.listMyRooms));

  app.get(
    '/',
    { preHandler: [authenticate, adminOnly, validate({ query: listRoomsQuery })] },
    route(controller.listRooms),
  );
  app.post('/', { preHandler: [authenticate, adminOnly, validate({ body: createRoomBody })] }, route(controller.createRoom));
  app.patch(
    '/:id',
    { preHandler: [authenticate, adminOnly, validate({ params: idParams, body: updateRoomBody })] },
    route(controller.updateRoom),
  );
  app.get(
    '/:id/qr',
    { preHandler: [authenticate, adminOnly, validate({ params: idParams, query: qrQuery })] },
    route(controller.getRoomQr),
  );
}
