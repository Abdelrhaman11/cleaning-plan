import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import multipart from '@fastify/multipart';
import rateLimit from '@fastify/rate-limit';
import type { FastifyInstance } from 'fastify';
import { corsOrigins, env, maxPhotoBytes } from './config/env';
import auditRouter from './modules/audit/audit.router';
import authRouter from './modules/auth/auth.router';
import reportRouter from './modules/reports/report.router';
import roomRouter from './modules/rooms/room.router';
import scanRouter from './modules/scans/scan.router';
import scheduleRouter from './modules/schedules/schedule.router';
import userRouter from './modules/users/user.router';

/**
 * Equivalent of the Express app.router.js: CORS, JSON handling (built into Fastify),
 * security headers, rate limiting, then every module router.
 */
export async function registerAppRoutes(app: FastifyInstance): Promise<void> {
  await app.register(helmet, { contentSecurityPolicy: false });
  await app.register(cors, {
    origin: corsOrigins,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    exposedHeaders: ['Content-Disposition'],
    maxAge: 86400,
  });
  await app.register(rateLimit, {
    global: true,
    max: env.RATE_LIMIT_MAX,
    timeWindow: '1 minute',
    errorResponseBuilder: (_req, context) => ({
      statusCode: 429,
      error: 'Too Many Requests',
      message: `Rate limit exceeded. Retry in ${context.after}.`,
    }),
  });
  await app.register(multipart, { limits: { fileSize: maxPhotoBytes, files: 1, fields: 5 } });

  app.get('/health', { config: { rateLimit: false } }, async () => ({ status: 'ok', time: new Date().toISOString() }));

  await app.register(authRouter, { prefix: '/auth' });
  await app.register(userRouter, { prefix: '/users' });
  await app.register(roomRouter, { prefix: '/rooms' });
  await app.register(scheduleRouter); // /rooms/:id/schedules and /schedules/:id
  await app.register(scanRouter, { prefix: '/scans' });
  await app.register(reportRouter, { prefix: '/reports' });
  await app.register(auditRouter, { prefix: '/audit' });
}
