import { createApp } from './app.js';
import { ensureAdminFromEnv } from './bootstrapAdmin.js';
import { config } from './config/env.js';
import { closeDataStore, initDataStore } from './store/index.js';

async function main() {
  const store = await initDataStore();
  await ensureAdminFromEnv();

  const app = createApp();
  const server = app.listen(config.port, () => {
    console.log(
      `[server] EMBER & SPICE API listening on http://localhost:${config.port} (${store.mode})`,
    );
  });

  const shutdown = async (signal: string) => {
    console.log(`[server] ${signal} received. Closing gracefully.`);
    server.close(async () => {
      await closeDataStore();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((error) => {
  console.error('[server] Failed to start:', error);
  process.exit(1);
});
