import { buildApp } from './src/app';
import { env } from './src/config/env';
import { ensureStorageBucket } from './src/utils/storage';

async function main(): Promise<void> {
  const app = await buildApp();
  await ensureStorageBucket(app.log);

  const close = async (signal: string) => {
    app.log.info(`${signal} received, shutting down`);
    try {
      await app.close();
      process.exit(0);
    } catch (err) {
      app.log.error(err);
      process.exit(1);
    }
  };
  process.on('SIGINT', () => void close('SIGINT'));
  process.on('SIGTERM', () => void close('SIGTERM'));

  await app.listen({ port: env.PORT, host: env.HOST });
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('Failed to start the server:', err);
  process.exit(1);
});
