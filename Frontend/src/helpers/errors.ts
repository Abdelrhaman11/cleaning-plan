import { ApiError } from '@/services/api.service';

/** Message that is safe to show to the user (no stack traces, no internals for 5xx / unknown errors). */
export function getErrorMessage(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (err instanceof ApiError) {
    if (err.statusCode === 0) return err.message;
    if (err.statusCode === 429) return 'Too many requests. Please wait a moment and try again.';
    if (err.statusCode === 403) return 'You do not have permission to perform this action.';
    if (err.statusCode >= 500) return fallback;
    return err.message;
  }
  return fallback;
}

export const isCanceled = (err: unknown): boolean => err instanceof ApiError && err.error === 'Canceled';
