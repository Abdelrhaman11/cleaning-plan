import { STATUS_CODES } from 'node:http';
import type { ZodError } from 'zod';

/** Every error the API intentionally returns: { statusCode, error, message }. */
export class AppError extends Error {
  readonly statusCode: number;
  readonly error: string;

  constructor(statusCode: number, message: string) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.error = STATUS_CODES[statusCode] ?? 'Error';
  }
}

export const badRequest = (m: string) => new AppError(400, m);
export const unauthorized = (m = 'Authentication required') => new AppError(401, m);
export const forbidden = (m = 'You do not have permission to perform this action') => new AppError(403, m);
export const notFound = (m = 'Resource not found') => new AppError(404, m);
export const conflict = (m: string) => new AppError(409, m);
export const unprocessable = (m: string) => new AppError(422, m);
export const tooManyRequests = (m: string) => new AppError(429, m);

export function formatZodError(error: ZodError, location?: string): string {
  return error.issues
    .map((issue) => {
      const path = [location, ...issue.path].filter((p) => p !== undefined && p !== '').join('.');
      return `${path || 'request'}: ${issue.message}`;
    })
    .join('; ');
}
