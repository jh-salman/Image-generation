import { PrismaClient } from '@prisma/client';
import { isProduction } from '../config/env';
import { logger } from './logger';

export const prisma = new PrismaClient({
  log: isProduction
    ? [{ level: 'error', emit: 'event' }]
    : [
        { level: 'warn', emit: 'event' },
        { level: 'error', emit: 'event' },
      ],
});

prisma.$on('error', (e) => logger.error({ prisma: e }, 'Prisma error'));
if (!isProduction) {
  prisma.$on('warn', (e) => logger.warn({ prisma: e }, 'Prisma warning'));
}

export async function connectPrisma(): Promise<void> {
  await prisma.$connect();
  logger.info('PostgreSQL connected via Prisma');
}

export async function disconnectPrisma(): Promise<void> {
  await prisma.$disconnect();
  logger.info('PostgreSQL disconnected');
}
