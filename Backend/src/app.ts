import Fastify, { type FastifyInstance } from 'fastify';
import { env } from './config/env';
import { registerAppRoutes } from './app.router';
import { registerErrorHandlers } from './utils/errorHandler';

export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({
    trustProxy: env.TRUST_PROXY,
    logger: {
      level: env.LOG_LEVEL,
      redact: ['req.headers.authorization', 'req.headers.cookie'],
    },
    bodyLimit: 1_048_576,
    // Zod does all validation; reject unknown JSON bodies with the standard error format.
  });

  app.decorateRequest('auth', null);
  registerErrorHandlers(app);
  await registerAppRoutes(app);
  return app;
}
