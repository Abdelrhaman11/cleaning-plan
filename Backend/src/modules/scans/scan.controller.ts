import type { FastifyReply, FastifyRequest } from 'fastify';
import { getAuth } from '../../middleware/authentication';
import { badRequest, AppError } from '../../utils/errors';
import { maxPhotoBytes } from '../../config/env';
import * as service from './scan.service';
import type { AdminScansQuery, CreateScanBody, MyScansQuery, SyncScansBody } from './scan.validation';

export async function createScan(req: FastifyRequest<{ Body: CreateScanBody }>, reply: FastifyReply) {
  const { duplicate, scan } = await service.recordScan(getAuth(req).userId, req.body);
  // 201 = new cleaning recorded, 200 = idempotent replay of an existing scan
  return reply.status(duplicate ? 200 : 201).send({ duplicate, scan });
}

export async function syncScans(req: FastifyRequest<{ Body: SyncScansBody }>) {
  return service.syncScans(getAuth(req).userId, req.body.scans, req.log);
}

export async function uploadPhoto(req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
  if (!req.isMultipart()) throw new AppError(415, 'Send the photo as multipart/form-data');
  const file = await req.file({ limits: { fileSize: maxPhotoBytes, files: 1 } });
  if (!file) throw badRequest('A photo file is required (multipart field "photo")');

  const buffer = await file.toBuffer(); // throws 413 when the file exceeds MAX_PHOTO_SIZE_MB
  const result = await service.attachPhoto(getAuth(req), req.params.id, { buffer, mimetype: file.mimetype });
  return reply.status(result.already_uploaded ? 200 : 201).send(result);
}

export async function myScans(req: FastifyRequest<{ Querystring: MyScansQuery }>) {
  const { page, limit, from, to } = req.query;
  return service.listScans({ userId: getAuth(req).userId, page, limit, from, to });
}

export async function allScans(req: FastifyRequest<{ Querystring: AdminScansQuery }>) {
  const { page, limit, from, to, room_id, user_id } = req.query;
  return service.listScans({ roomId: room_id, userId: user_id, page, limit, from, to, admin: true });
}
