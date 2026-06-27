import { Router } from 'express';
import { prisma } from '../../lib/prisma';
import { redis } from '../../lib/redis';
import { asyncHandler } from '../../utils/asyncHandler';

export const healthRouter = Router();

// Liveness: process is up.
healthRouter.get('/', (_req, res) => {
  res.json({ status: 'ok', uptime: process.uptime(), timestamp: new Date().toISOString() });
});

// Readiness: dependencies are reachable.
healthRouter.get(
  '/ready',
  asyncHandler(async (_req, res) => {
    const checks = { database: 'down', redis: 'down' };
    try {
      await prisma.$queryRaw`SELECT 1`;
      checks.database = 'up';
    } catch {
      checks.database = 'down';
    }
    try {
      const pong = await redis.ping();
      checks.redis = pong === 'PONG' ? 'up' : 'down';
    } catch {
      checks.redis = 'down';
    }
    const healthy = Object.values(checks).every((v) => v === 'up');
    res.status(healthy ? 200 : 503).json({ status: healthy ? 'ready' : 'degraded', checks });
  }),
);
