import type { Server } from 'http';
import { createApp } from './app';
import { env } from './config/env';
import { logger } from './lib/logger';
import { connectPrisma, disconnectPrisma } from './lib/prisma';
import { connectRedis, disconnectRedis } from './lib/redis';

async function bootstrap(): Promise<void> {
  await connectPrisma();
  await connectRedis();

  const app = createApp();
  const server: Server = app.listen(env.PORT, () => {
    logger.info(`🚀 Salon Booking API listening on http://localhost:${env.PORT}`);
    logger.info(`Environment: ${env.NODE_ENV}`);
  });

  const shutdown = async (signal: string): Promise<void> => {
    logger.info(`${signal} received, shutting down gracefully...`);
    server.close(async () => {
      await Promise.allSettled([disconnectPrisma(), disconnectRedis()]);
      logger.info('Shutdown complete');
      process.exit(0);
    });
    // Force-exit if connections do not close in time.
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('unhandledRejection', (reason) => {
    logger.error({ reason }, 'Unhandled promise rejection');
  });
  process.on('uncaughtException', (err) => {
    logger.fatal({ err }, 'Uncaught exception, exiting');
    process.exit(1);
  });
}

bootstrap().catch((err) => {
  logger.fatal({ err }, 'Failed to start server');
  process.exit(1);
});
