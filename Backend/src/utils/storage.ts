import type { FastifyBaseLogger } from 'fastify';
import { supabaseAdmin } from '../../DB/connection';
import { env, maxPhotoBytes } from '../config/env';

export const PHOTO_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
const EXTENSIONS: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

export const extensionFor = (mime: string): string => EXTENSIONS[mime] ?? 'bin';

/** Check the real file signature, not just the client supplied Content-Type. */
export function matchesImageSignature(buf: Buffer, mime: string): boolean {
  if (buf.length < 12) return false;
  switch (mime) {
    case 'image/jpeg':
      return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    case 'image/png':
      return buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    case 'image/webp':
      return buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP';
    default:
      return false;
  }
}

/** Create the private bucket on first boot (idempotent) and make sure it is not public. */
export async function ensureStorageBucket(log: FastifyBaseLogger): Promise<void> {
  try {
    const existing = await supabaseAdmin.storage.getBucket(env.STORAGE_BUCKET);
    if (existing.data) {
      if (existing.data.public) {
        log.warn(`Bucket "${env.STORAGE_BUCKET}" was public - switching it to private`);
        await supabaseAdmin.storage.updateBucket(env.STORAGE_BUCKET, { public: false });
      }
      return;
    }
    const created = await supabaseAdmin.storage.createBucket(env.STORAGE_BUCKET, {
      public: false,
      fileSizeLimit: maxPhotoBytes,
      allowedMimeTypes: [...PHOTO_MIME_TYPES],
    });
    if (created.error) throw created.error;
    log.info(`Created private storage bucket "${env.STORAGE_BUCKET}"`);
  } catch (err) {
    log.error({ err }, `Could not verify storage bucket "${env.STORAGE_BUCKET}" - photo upload may fail`);
  }
}

/** path -> signed URL for the given storage object paths. */
export async function signedUrlsFor(paths: string[]): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  const unique = [...new Set(paths.filter(Boolean))];
  if (unique.length === 0) return result;

  const { data, error } = await supabaseAdmin.storage
    .from(env.STORAGE_BUCKET)
    .createSignedUrls(unique, env.SIGNED_URL_TTL_SECONDS);
  if (error) throw error;
  for (const item of data ?? []) {
    if (item.path && item.signedUrl) result.set(item.path, item.signedUrl);
  }
  return result;
}
