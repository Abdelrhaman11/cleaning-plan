import type { FastifyReply, FastifyRequest } from 'fastify';
import { getAuth } from '../../middleware/authentication';
import * as service from './room.service';
import type { CreateRoomBody, ListRoomsQuery, QrQuery, UpdateRoomBody } from './room.validation';

export async function listMyRooms(req: FastifyRequest) {
  return service.listMyRooms(getAuth(req).userId);
}

export async function listRooms(req: FastifyRequest<{ Querystring: ListRoomsQuery }>) {
  return service.listRooms(req.query);
}

export async function createRoom(req: FastifyRequest<{ Body: CreateRoomBody }>, reply: FastifyReply) {
  const room = await service.createRoom(req.body);
  return reply.status(201).send(room);
}

export async function updateRoom(req: FastifyRequest<{ Params: { id: string }; Body: UpdateRoomBody }>) {
  return service.updateRoom(req.params.id, req.body);
}

export async function getRoomQr(
  req: FastifyRequest<{ Params: { id: string }; Querystring: QrQuery }>,
  reply: FastifyReply,
) {
  const { contentType, body, room } = await service.renderRoomQr(req.params.id, req.query.format);
  const filename = `qr-${room.name.replace(/[^A-Za-z0-9_-]+/g, '_')}-floor${room.floor}.${req.query.format}`;
  return reply
    .header('Cache-Control', 'no-store')
    .header('Content-Disposition', `inline; filename="${filename}"`)
    .type(contentType)
    .send(body);
}
