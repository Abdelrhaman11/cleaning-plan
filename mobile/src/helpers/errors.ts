import { ApiError } from '@/services/api.service';

/** Message that is safe to show: 4xx messages from the API are shown; 5xx / unknown errors become a generic text. */
export function getErrorMessage(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (err instanceof ApiError) {
    if (err.statusCode === 0) return err.message;
    if (err.statusCode === 429) return 'Too many attempts. Please wait a moment and try again.';
    if (err.statusCode === 403) return err.message || 'You do not have permission to do this.';
    if (err.statusCode >= 500) return fallback;
    return err.message;
  }
  return fallback;
}
