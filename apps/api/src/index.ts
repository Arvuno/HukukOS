import { loadEnv } from './config.js';
import { buildApp } from './app.js';

async function main(): Promise<void> {
  const env = loadEnv();
  const { app, container } = await buildApp({ env });

  try {
    await app.listen({ port: env.PORT, host: env.HOST });
    container.log.info({ port: env.PORT, host: env.HOST }, 'HukukOS API listening');
  } catch (err) {
    container.log.error({ err }, 'failed to start');
    process.exit(1);
  }

  for (const sig of ['SIGINT', 'SIGTERM'] as const) {
    process.on(sig, () => {
      container.log.info({ signal: sig }, 'shutting down');
      void app.close().then(() => process.exit(0));
    });
  }
}

void main();
