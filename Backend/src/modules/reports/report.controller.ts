import type { FastifyReply, FastifyRequest } from 'fastify';
import * as service from './report.service';
import type { OverdueQuery, ProofQuery } from './report.validation';

export async function overdue(req: FastifyRequest<{ Querystring: OverdueQuery }>) {
  return service.overdueReport(req.query);
}

export async function summary() {
  return service.summary();
}

export async function proof(req: FastifyRequest<{ Querystring: ProofQuery }>, reply: FastifyReply) {
  const file = await service.proofExport(req.query);
  return reply
    .header('Content-Disposition', `attachment; filename="${file.filename}"`)
    .header('Cache-Control', 'no-store')
    .type(file.contentType)
    .send(file.body);
}
