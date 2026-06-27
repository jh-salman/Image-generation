import { randomUUID } from 'crypto';
import { redis } from './redis';
import { ConflictError } from '../utils/errors';

const RELEASE_SCRIPT = `
if redis.call("get", KEYS[1]) == ARGV[1] then
  return redis.call("del", KEYS[1])
else
  return 0
end`;

/**
 * Acquire a Redis-based distributed lock for the given key. Used to serialize
 * booking creation per staff member so two requests cannot double-book the same
 * time slot. Throws ConflictError if the lock cannot be acquired in time.
 */
export async function withLock<T>(
  key: string,
  fn: () => Promise<T>,
  opts: { ttlMs?: number; retries?: number; retryDelayMs?: number } = {},
): Promise<T> {
  const { ttlMs = 5000, retries = 10, retryDelayMs = 100 } = opts;
  const lockKey = `lock:${key}`;
  const token = randomUUID();

  let acquired = false;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const result = await redis.set(lockKey, token, 'PX', ttlMs, 'NX');
    if (result === 'OK') {
      acquired = true;
      break;
    }
    await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
  }

  if (!acquired) {
    throw new ConflictError('Resource is busy, please retry');
  }

  try {
    return await fn();
  } finally {
    await redis.eval(RELEASE_SCRIPT, 1, lockKey, token).catch(() => undefined);
  }
}
