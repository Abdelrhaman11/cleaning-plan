import 'dotenv/config';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Client } from 'pg';

/** Applies DB/migrations/*.sql in order using DATABASE_URL (each file once, tracked in public.schema_migrations). */
async function main(): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error('DATABASE_URL is not set (Supabase -> Project Settings -> Database -> Connection string).');
    process.exit(1);
  }

  const sourceDir = join(process.cwd(), 'DB', 'migrations');
  const files = readdirSync(sourceDir).filter((f) => f.endsWith('.sql')).sort();

  const client = new Client({ connectionString: url, ssl: /localhost|127\.0\.0\.1/.test(url) ? undefined : { rejectUnauthorized: false } });
  await client.connect();
  try {
    await client.query(
      'create table if not exists public.schema_migrations (name text primary key, applied_at timestamptz not null default now())',
    );
    const done = new Set((await client.query<{ name: string }>('select name from public.schema_migrations')).rows.map((r) => r.name));

    for (const file of files) {
      if (done.has(file)) {
        console.log(`- ${file} (already applied)`);
        continue;
      }
      console.log(`> applying ${file}`);
      await client.query('begin');
      try {
        await client.query(readFileSync(join(sourceDir, file), 'utf8'));
        await client.query('insert into public.schema_migrations (name) values ($1)', [file]);
        await client.query('commit');
      } catch (err) {
        await client.query('rollback');
        throw err;
      }
    }
    console.log('Migrations finished.');
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error('Migration failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
