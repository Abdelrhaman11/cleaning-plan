import { STATUS_CODES } from 'node:http';
import type { FastifyError, FastifyInstance } from 'fastify';
import { ZodError } from 'zod';
import { AppError, formatZodError } from './errors';

interface ErrorBody {
  statusCode: number;
  error: string;
  message: string;
}

/**
 * Global error handling (replaces Express' asyncHandler + global error middleware).
 * Fastify already forwards rejected promises from async handlers/hooks here, so no
 * try/catch wrapper is needed. Every response uses { statusCode, error, message }.
 */
export function registerErrorHandlers(app: FastifyInstance): void {
  app.setNotFoundHandler((req, reply) => {
    const body: ErrorBody = {
      statusCode: 404,
      error: 'Not Found',
      message: `Route ${req.method} ${req.url.split('?')[0]} not found`,
    };
    return reply.status(404).send(body);
  });

  app.setErrorHandler((err: FastifyError, req, reply) => {
    let body: ErrorBody;

    if (err instanceof AppError) {
      body = { statusCode: err.statusCode, error: err.error, message: err.message };
    } else if ((err as unknown) instanceof ZodError) {
      body = { statusCode: 400, error: 'Bad Request', message: formatZodError(err as unknown as ZodError) };
    } else {
      const status = typeof err.statusCode === 'number' ? err.statusCode : 500;
      if (status >= 400 && status < 500) {
        // Fastify / plugin errors (invalid JSON, payload too large, rate limit, ...)
        body = { statusCode: status, error: STATUS_CODES[status] ?? 'Error', message: err.message };
      } else {
        req.log.error({ err }, 'Unhandled error');
        body = { statusCode: 500, error: 'Internal Server Error', message: 'Something went wrong. Please try again later.' };
      }
    }

    return reply.status(body.statusCode).send(body);
  });
}
