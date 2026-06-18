import Redis from 'ioredis';
import { redisConfig } from '@config/index';
import { logInfo, logWarn, logError } from '@utils/logger';

let redisClient: Redis | null = null;

export function getRedisClient(): Redis | null {
  if (!redisConfig.url) {
    return null;
  }

  if (!redisClient) {
    redisClient = new Redis(redisConfig.url, {
      maxRetriesPerRequest: 3,
      lazyConnect: true,
    });

    redisClient.on('error', (error) => {
      logError('Redis connection error', error);
    });
  }

  return redisClient;
}

export async function connectRedis(): Promise<boolean> {
  const client = getRedisClient();
  if (!client) {
    return false;
  }

  try {
    if (client.status === 'ready') {
      return true;
    }
    await client.connect();
    logInfo('Redis connected');
    return true;
  } catch (error) {
    logWarn('Redis unavailable, falling back to configured rate limit store', { error });
    return false;
  }
}

export async function disconnectRedis(): Promise<void> {
  if (redisClient) {
    await redisClient.quit();
    redisClient = null;
    logInfo('Redis disconnected');
  }
}
