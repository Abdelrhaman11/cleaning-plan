import type { PostgrestError } from '@supabase/supabase-js';
import { AppError, forbidden } from './errors';

/** Translate Postgres / PostgREST errors into API errors. Unknown ones become 500s (logged by the global handler). */
export function throwDbError(error: PostgrestError): never {
  switch (error.code) {
    case '23505':
      throw new AppError(409, 'A record with the same unique value already exists');
    case '23503':
      throw new AppError(400, 'A referenced record does not exist or is still in use');
    case '23514':
    case '23502':
      throw new AppError(400, 'The data violates a database constraint');
    case '22P02':
    case '22007':
    case '22008':
      throw new AppError(400, 'Invalid input value');
    case '42501':
      throw forbidden('This record cannot be modified');
    default:
      throw new Error(`Database error [${error.code}]: ${error.message}`);
  }
}

interface DbResult<T> {
  data: T | null;
  error: PostgrestError | null;
}

export function unwrap<T>(res: DbResult<T>): T {
  if (res.error) throwDbError(res.error);
  if (res.data === null) throw new Error('Database returned no data');
  return res.data;
}

export function unwrapMaybe<T>(res: DbResult<T>): T | null {
  if (res.error) throwDbError(res.error);
  return res.data;
}

/** PostgREST caps every response (1000 rows by default): walk all pages. */
export async function fetchAllPages<T>(
  build: (from: number, to: number) => PromiseLike<DbResult<T[]>>,
  pageSize = 1000,
): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const rows = unwrap(await build(from, from + pageSize - 1));
    out.push(...rows);
    if (rows.length < pageSize) break;
  }
  return out;
}
