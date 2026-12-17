import type { FastifyReply, FastifyRequest } from 'fastify';
import * as service from './schedule.service';
import type { CreateScheduleBody, UpdateScheduleBody } from './schedule.validation';

type IdParams = { id: string };

export async function createSchedule(
  req: FastifyRequest<{ Params: IdParams; Body: CreateScheduleBody }>,
  reply: FastifyReply,
) {
  const schedule = await service.createSchedule(req.params.id, req.body);
  return reply.status(201).send(schedule);
}

export async function listRoomSchedules(req: FastifyRequest<{ Params: IdParams }>) {
  return service.listRoomSchedules(req.params.id);
}

export async function updateSchedule(req: FastifyRequest<{ Params: IdParams; Body: UpdateScheduleBody }>) {
  return service.updateSchedule(req.params.id, req.body);
}
