import type { FastifyInstance } from 'fastify';
import { env } from '../../config/env';
import { authenticate } from '../../middleware/authentication';
import { validate } from '../../middleware/validation';
import { route } from '../../utils/route';
import * as controller from './auth.controller';
import {
  confirmQuery,
  forgotPasswordBody,
  loginBody,
  refreshBody,
  registerBody,
  resetPasswordBody,
} from './auth.validation';

export default async function authRouter(app: FastifyInstance): Promise<void> {
  const limit = { rateLimit: { max: env.AUTH_RATE_LIMIT_MAX, timeWindow: '1 minute' } };

  // Express: router.post('/register', validationMiddleware, controller)
  // Fastify: same order, expressed as an ordered preHandler array.
  app.post('/register', { config: limit, preHandler: [validate({ body: registerBody })] }, route(controller.register));
  app.get('/confirm', { config: limit, preHandler: [validate({ query: confirmQuery })] }, route(controller.confirmEmail));
  app.post('/login', { config: limit, preHandler: [validate({ body: loginBody })] }, route(controller.login));
  app.post('/refresh', { config: limit, preHandler: [validate({ body: refreshBody })] }, route(controller.refresh));
  app.post(
    '/forgot-password',
    { config: limit, preHandler: [validate({ body: forgotPasswordBody })] },
    route(controller.forgotPassword),
  );
  app.post(
    '/reset-password',
    { config: limit, preHandler: [validate({ body: resetPasswordBody })] },
    route(controller.resetPassword),
  );

  app.get('/me', { preHandler: [authenticate] }, route(controller.me));
  app.post('/logout', { preHandler: [authenticate] }, route(controller.logout));
}
