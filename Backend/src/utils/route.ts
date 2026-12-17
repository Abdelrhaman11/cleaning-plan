import type { FastifyReply, FastifyRequest, RouteGenericInterface, RouteHandlerMethod } from 'fastify';

/**
 * Lets controllers declare precise request types (FastifyRequest<{ Body: X }>) while the
 * Zod `validate` preHandler - which runs first - guarantees that shape at runtime.
 */
export function route<G extends RouteGenericInterface>(
  handler: (req: FastifyRequest<G>, reply: FastifyReply) => unknown,
): RouteHandlerMethod {
  return handler as unknown as RouteHandlerMethod;
}
