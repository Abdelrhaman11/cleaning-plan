import { z } from 'zod';

const email = z.string().trim().toLowerCase().email('Invalid email address').max(254);

const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/\d/, 'Password must contain a number');

export const registerBody = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email,
  password,
});

export const loginBody = z.object({
  email,
  password: z.string().min(1, 'Password is required').max(72),
});

export const refreshBody = z.object({
  refresh_token: z.string().min(10, 'refresh_token is required'),
});

export const forgotPasswordBody = z.object({ email });

export const resetPasswordBody = z.object({
  email,
  code: z.string().trim().regex(/^\d{6,10}$/, 'Code must be the numeric code from the email'),
  password,
});

export const confirmQuery = z.object({
  token_hash: z.string().min(10, 'token_hash is required'),
  type: z.enum(['signup', 'email']).default('email'),
});

export type RegisterBody = z.infer<typeof registerBody>;
export type LoginBody = z.infer<typeof loginBody>;
export type RefreshBody = z.infer<typeof refreshBody>;
export type ForgotPasswordBody = z.infer<typeof forgotPasswordBody>;
export type ResetPasswordBody = z.infer<typeof resetPasswordBody>;
export type ConfirmQuery = z.infer<typeof confirmQuery>;
