import type { FastifyRequest } from 'fastify';
import * as service from './audit.service';
import type { AuditListQuery } from './audit.validation';

export async function verify() {
  return service.verifyChain();
}

export async function list(req: FastifyRequest<{ Querystring: AuditListQuery }>) {
  return service.listAudit(req.query);
}
