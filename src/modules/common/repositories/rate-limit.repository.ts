import { getRedisClient } from '@database/redis';
import { orderRateLimitConfig } from '@config/index';
import { logWarn } from '@utils/logger';

export interface RateLimitRecord {
  count: number;
  resetTime: number;
}

export interface RateLimitRepository {
  increment(identifier: string, endpoint: string, windowMs: number): Promise<RateLimitRecord>;
  get(identifier: string, endpoint: string): Promise<RateLimitRecord | null>;
  reset(identifier: string, endpoint: string): Promise<void>;
  cleanupExpired(): Promise<number>;
}

function buildKey(identifier: string, endpoint: string): string {
  return `ratelimit:${identifier}:${endpoint}`;
}

class MemoryRateLimitRepository implements RateLimitRepository {
  private readonly store = new Map<string, RateLimitRecord>();

  async increment(identifier: string, endpoint: string, windowMs: number): Promise<RateLimitRecord> {
    const key = buildKey(identifier, endpoint);
    const now = Date.now();
    const existing = this.store.get(key);

    if (!existing || existing.resetTime <= now) {
      const record = { count: 1, resetTime: now + windowMs };
      this.store.set(key, record);
      return record;
    }

    existing.count += 1;
    return existing;
  }

  async get(identifier: string, endpoint: string): Promise<RateLimitRecord | null> {
    const key = buildKey(identifier, endpoint);
    const record = this.store.get(key);
    if (!record || record.resetTime <= Date.now()) {
      return null;
    }
    return record;
  }

  async reset(identifier: string, endpoint: string): Promise<void> {
    this.store.delete(buildKey(identifier, endpoint));
  }

  async cleanupExpired(): Promise<number> {
    const now = Date.now();
    let deleted = 0;
    for (const [key, record] of this.store.entries()) {
      if (record.resetTime <= now) {
        this.store.delete(key);
        deleted += 1;
      }
    }
    return deleted;
  }
}

class RedisRateLimitRepository implements RateLimitRepository {
  async increment(identifier: string, endpoint: string, windowMs: number): Promise<RateLimitRecord> {
    const client = getRedisClient();
    if (!client) {
      throw new Error('Redis client unavailable');
    }

    const key = buildKey(identifier, endpoint);
    const count = await client.incr(key);

    if (count === 1) {
      await client.pexpire(key, windowMs);
    }

    const ttl = await client.pttl(key);
    const resetTime = Date.now() + (ttl > 0 ? ttl : windowMs);

    return { count, resetTime };
  }

  async get(identifier: string, endpoint: string): Promise<RateLimitRecord | null> {
    const client = getRedisClient();
    if (!client) {
      return null;
    }

    const key = buildKey(identifier, endpoint);
    const [countStr, ttl] = await Promise.all([client.get(key), client.pttl(key)]);

    if (!countStr || ttl <= 0) {
      return null;
    }

    return {
      count: Number.parseInt(countStr, 10),
      resetTime: Date.now() + ttl,
    };
  }

  async reset(identifier: string, endpoint: string): Promise<void> {
    const client = getRedisClient();
    if (client) {
      await client.del(buildKey(identifier, endpoint));
    }
  }

  async cleanupExpired(): Promise<number> {
    return 0;
  }
}

const memoryRepository = new MemoryRateLimitRepository();
const redisRepository = new RedisRateLimitRepository();

function resolveStore(): RateLimitRepository {
  const store = orderRateLimitConfig.store;

  if (store === 'redis' && getRedisClient()) {
    return redisRepository;
  }

  if (store === 'redis') {
    logWarn('Redis rate limit store requested but Redis is unavailable, using memory store');
  }

  return memoryRepository;
}

export function getRateLimitRepository(): RateLimitRepository {
  return resolveStore();
}

export const rateLimitRepository = {
  increment: (...args: Parameters<RateLimitRepository['increment']>) =>
    resolveStore().increment(...args),
  get: (...args: Parameters<RateLimitRepository['get']>) => resolveStore().get(...args),
  reset: (...args: Parameters<RateLimitRepository['reset']>) => resolveStore().reset(...args),
  cleanupExpired: () => resolveStore().cleanupExpired(),
};
