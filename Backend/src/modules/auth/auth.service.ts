import type { AuthError, Session } from '@supabase/supabase-js';
import { createAnonClient, supabaseAdmin } from '../../../DB/connection';
import { PROFILE_COLUMNS, type Profile } from '../../../DB/models';
import { env } from '../../config/env';
import { clearAuthCache, dropFromAuthCache } from '../../middleware/authentication';
import { unwrap } from '../../utils/db';
import { AppError, badRequest, conflict, tooManyRequests, unauthorized } from '../../utils/errors';
import type {
  ConfirmQuery,
  ForgotPasswordBody,
  LoginBody,
  RefreshBody,
  RegisterBody,
  ResetPasswordBody,
} from './auth.validation';

/** Translate Supabase Auth errors into the API error format. */
export function mapAuthError(e: AuthError): AppError {
  switch (e.code) {
    case 'invalid_credentials':
      return new AppError(401, 'Invalid email or password');
    case 'email_not_confirmed':
      return new AppError(403, 'Email is not confirmed yet. Please open the confirmation link sent to your inbox.');
    case 'user_already_exists':
    case 'email_exists':
      return new AppError(409, 'An account with this email already exists');
    case 'weak_password':
      return new AppError(400, e.message);
    case 'over_request_rate_limit':
    case 'over_email_send_rate_limit':
    case 'over_sms_send_rate_limit':
      return new AppError(429, 'Too many requests. Please try again later.');
    case 'otp_expired':
    case 'otp_disabled':
      return new AppError(400, 'The code is invalid or has expired');
    default: {
      const status = e.status && e.status >= 400 && e.status < 600 ? e.status : 500;
      return new AppError(status >= 500 ? 502 : status, e.message);
    }
  }
}

function sessionDto(session: Session) {
  return {
    access_token: session.access_token,
    refresh_token: session.refresh_token,
    token_type: 'bearer' as const,
    expires_in: session.expires_in,
    expires_at: session.expires_at ?? Math.floor(Date.now() / 1000) + session.expires_in,
  };
}

async function loadProfile(userId: string): Promise<Profile> {
  return unwrap<Profile>(await supabaseAdmin.from('profiles').select(PROFILE_COLUMNS).eq('id', userId).single());
}

async function setStatus(userId: string, status: 'online' | 'offline'): Promise<void> {
  await supabaseAdmin.from('profiles').update({ status }).eq('id', userId);
}

/**
 * Register -> Supabase Auth sends the confirmation email (replaces bcryptjs + crypto + nodemailer).
 * The profile row is created by a database trigger; the role is always 'staff'.
 */
export async function register(input: RegisterBody) {
  const client = createAnonClient();
  const { data, error } = await client.auth.signUp({
    email: input.email,
    password: input.password,
    options: {
      data: { name: input.name },
      ...(env.EMAIL_CONFIRM_REDIRECT_URL ? { emailRedirectTo: env.EMAIL_CONFIRM_REDIRECT_URL } : {}),
    },
  });
  if (error) throw mapAuthError(error);

  // Supabase hides duplicates (anti-enumeration) by returning a user without identities.
  if (!data.user || (data.user.identities && data.user.identities.length === 0)) {
    throw conflict('An account with this email already exists');
  }

  return {
    user: { id: data.user.id, name: input.name, email: input.email, role: 'staff' as const },
    email_confirmation_required: !data.session,
    message: data.session
      ? 'Registration successful.'
      : 'Registration successful. Please check your email and open the confirmation link to activate your account.',
    session: data.session ? sessionDto(data.session) : null,
  };
}

/** Second "activation" endpoint: the link in the email lands here (token_hash comes from the email template). */
export async function confirmEmail(input: ConfirmQuery) {
  const client = createAnonClient();
  const { error } = await client.auth.verifyOtp({ token_hash: input.token_hash, type: input.type });
  if (error) throw badRequest('The confirmation link is invalid or has expired');
  return { confirmed: true, message: 'Email confirmed successfully ✅ You can now log in.' };
}

export async function login(input: LoginBody) {
  const client = createAnonClient();
  const { data, error } = await client.auth.signInWithPassword({ email: input.email, password: input.password });
  if (error) throw mapAuthError(error);
  if (!data.session || !data.user) throw unauthorized('Invalid email or password');

  await setStatus(data.user.id, 'online');
  const profile = await loadProfile(data.user.id);
  return { ...sessionDto(data.session), user: profile };
}

/** Short-lived access token + rotating refresh token (lifetime configured in Supabase Auth settings). */
export async function refresh(input: RefreshBody) {
  const client = createAnonClient();
  const { data, error } = await client.auth.refreshSession({ refresh_token: input.refresh_token });
  if (error || !data.session) throw unauthorized('Invalid or expired refresh token. Please log in again.');
  return sessionDto(data.session);
}

export async function logout(userId: string, token: string) {
  const { error } = await supabaseAdmin.auth.admin.signOut(token, 'local');
  dropFromAuthCache(token);
  await setStatus(userId, 'offline');
  if (error && error.status !== 401 && error.status !== 403) throw mapAuthError(error);
  return { message: 'Logged out' };
}

const GENERIC_FORGOT_MESSAGE = 'If an account exists for this email, a reset code has been sent.';

/**
 * Forgot password: limited to PASSWORD_RESET_MAX_PER_HOUR requests per email per hour.
 * The email (with the numeric code) is sent by Supabase Auth. Codes expire according to the
 * "Email OTP Expiration" setting in Supabase (set it to 3600s = 1 hour).
 */
export async function forgotPassword(input: ForgotPasswordBody) {
  const since = new Date(Date.now() - 3_600_000).toISOString();

  const { count, error: countError } = await supabaseAdmin
    .from('password_reset_requests')
    .select('id', { count: 'exact', head: true })
    .eq('email', input.email)
    .gte('requested_at', since);
  if (countError) throw new Error(`Database error: ${countError.message}`);

  if ((count ?? 0) >= env.PASSWORD_RESET_MAX_PER_HOUR) {
    throw tooManyRequests(
      `Too many reset requests. You can request at most ${env.PASSWORD_RESET_MAX_PER_HOUR} codes per hour.`,
    );
  }

  await supabaseAdmin.from('password_reset_requests').insert({ email: input.email });
  // housekeeping: drop records older than a day
  await supabaseAdmin
    .from('password_reset_requests')
    .delete()
    .lt('requested_at', new Date(Date.now() - 86_400_000).toISOString());

  const client = createAnonClient();
  const { error } = await client.auth.resetPasswordForEmail(input.email, {
    ...(env.PASSWORD_RESET_REDIRECT_URL ? { redirectTo: env.PASSWORD_RESET_REDIRECT_URL } : {}),
  });
  if (error && (error.code === 'over_email_send_rate_limit' || error.code === 'over_request_rate_limit')) {
    throw mapAuthError(error);
  }
  // Any other failure is logged by the caller's logger via thrown Error only if it's unexpected;
  // we deliberately answer the same way for unknown emails (no account enumeration).
  if (error && (error.status ?? 500) >= 500) throw new Error(`Supabase Auth error: ${error.message}`);

  return { message: GENERIC_FORGOT_MESSAGE };
}

/**
 * Reset password: email + code + new password.
 * 1) Verify the code (single use)  2) set the new password  3) revoke ALL sessions / refresh tokens.
 */
export async function resetPassword(input: ResetPasswordBody) {
  const client = createAnonClient();
  const { data, error } = await client.auth.verifyOtp({ email: input.email, token: input.code, type: 'recovery' });
  if (error || !data.user || !data.session) throw badRequest('The code is invalid or has expired');

  const update = await supabaseAdmin.auth.admin.updateUserById(data.user.id, { password: input.password });
  if (update.error) throw mapAuthError(update.error);

  const revoke = await supabaseAdmin.auth.admin.signOut(data.session.access_token, 'global');
  if (revoke.error && revoke.error.status !== 401 && revoke.error.status !== 403) throw mapAuthError(revoke.error);

  clearAuthCache();
  await setStatus(data.user.id, 'offline');
  return { message: 'Password updated successfully. Please log in with your new password.' };
}
