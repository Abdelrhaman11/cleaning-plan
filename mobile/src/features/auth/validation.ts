/** Client-side checks that mirror the backend's Zod rules (the server stays the source of truth). */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const validateEmail = (v: string): string | undefined => (EMAIL_RE.test(v.trim()) ? undefined : 'Enter a valid email address');

export function validateNewPassword(v: string): string | undefined {
  if (v.length < 8) return 'Use at least 8 characters';
  if (v.length > 72) return 'Use at most 72 characters';
  if (!/[A-Za-z]/.test(v)) return 'Include at least one letter';
  if (!/\d/.test(v)) return 'Include at least one number';
  return undefined;
}

export function validateName(v: string): string | undefined {
  const t = v.trim();
  if (t.length < 2) return 'Enter your full name';
  if (t.length > 100) return 'Use at most 100 characters';
  return undefined;
}

export const validateCode = (v: string): string | undefined => (/^\d{6,10}$/.test(v.trim()) ? undefined : 'Enter the numeric code from the email');

export const hasErrors = (e: Record<string, string | undefined>): boolean => Object.values(e).some(Boolean);
