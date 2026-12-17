import type { FastifyRequest } from 'fastify';
import type { ZodTypeAny } from 'zod';
import { badRequest, formatZodError } from '../utils/errors';

interface Schemas {
  params?: ZodTypeAny;
  query?: ZodTypeAny;
  body?: ZodTypeAny;
}

/**
 * preHandler #3 - Zod validation (the Fastify equivalent of the Express validation middleware).
 * Parsed (coerced / trimmed / defaulted) values replace req.params / req.query / req.body.
 */
export const validate =
  (schemas: Schemas) =>
  async (req: FastifyRequest): Promise<void> => {
    for (const key of ['params', 'query', 'body'] as const) {
      const schema = schemas[key];
      if (!schema) continue;
      const result = schema.safeParse(req[key]);
      if (!result.success) throw badRequest(formatZodError(result.error, key));
      (req as unknown as Record<string, unknown>)[key] = result.data;
    }
  };
