import { randomBytes } from 'node:crypto';
import QRCode from 'qrcode';
import { z } from 'zod';

/**
 * Single home of everything QR related: token generation, the payload that is
 * printed in the QR image, parsing it back, validation and rendering.
 */
const PREFIX = 'cpm:';

export const generateQrToken = (): string => randomBytes(24).toString('base64url');

export const buildQrPayload = (token: string): string => `${PREFIX}${token}`;

export function parseQrPayload(raw: string): string {
  const v = raw.trim();
  return v.startsWith(PREFIX) ? v.slice(PREFIX.length) : v;
}

/** Accepts the raw token or the scanned payload ("cpm:<token>") and yields the bare token. */
export const qrTokenSchema = z
  .string()
  .trim()
  .regex(/^(cpm:)?[A-Za-z0-9_-]{16,64}$/, 'Invalid QR code')
  .transform(parseQrPayload);

export async function renderQrPng(token: string): Promise<Buffer> {
  return QRCode.toBuffer(buildQrPayload(token), { type: 'png', width: 640, margin: 2, errorCorrectionLevel: 'M' });
}

export async function renderQrSvg(token: string): Promise<string> {
  return QRCode.toString(buildQrPayload(token), { type: 'svg', margin: 2, errorCorrectionLevel: 'M' });
}
