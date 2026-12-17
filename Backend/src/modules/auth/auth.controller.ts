import type { FastifyReply, FastifyRequest } from 'fastify';
import { getAuth } from '../../middleware/authentication';
import * as service from './auth.service';
import type {
  ConfirmQuery,
  ForgotPasswordBody,
  LoginBody,
  RefreshBody,
  RegisterBody,
  ResetPasswordBody,
} from './auth.validation';

export async function register(req: FastifyRequest<{ Body: RegisterBody }>, reply: FastifyReply) {
  const result = await service.register(req.body);
  return reply.status(201).send(result);
}

export async function confirmEmail(req: FastifyRequest<{ Querystring: ConfirmQuery }>, reply: FastifyReply) {
  const result = await service.confirmEmail(req.query);
  if (req.headers.accept?.includes('text/html')) {
    return reply
      .type('text/html; charset=utf-8')
      .send(
        '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
          '<title>Email confirmed</title><body style="font-family:system-ui,sans-serif;text-align:center;padding:4rem 1rem">' +
          '<h1>✅ Email confirmed</h1><p>Your account is active. You can close this tab and log in.</p></body></html>',
      );
  }
  return result;
}

export async function login(req: FastifyRequest<{ Body: LoginBody }>) {
  return service.login(req.body);
}

export async function refresh(req: FastifyRequest<{ Body: RefreshBody }>) {
  return service.refresh(req.body);
}

export async function logout(req: FastifyRequest) {
  const auth = getAuth(req);
  return service.logout(auth.userId, auth.token);
}

export async function forgotPassword(req: FastifyRequest<{ Body: ForgotPasswordBody }>) {
  return service.forgotPassword(req.body);
}

export async function resetPassword(req: FastifyRequest<{ Body: ResetPasswordBody }>) {
  return service.resetPassword(req.body);
}

export async function me(req: FastifyRequest) {
  return getAuth(req).profile;
}
