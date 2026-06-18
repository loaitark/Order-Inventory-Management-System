import { idempotencyService } from '../services/idempotency.service';
import { rateLimiterService } from '../services/rate-limiter.service';
import { logInfo } from '@utils/logger';

const CLEANUP_INTERVAL_MS = 24 * 60 * 60 * 1000;

let cleanupTimer: NodeJS.Timeout | null = null;

export function startIdempotencyCleanupJob(): void {
  if (cleanupTimer) {
    return;
  }

  const runCleanup = async (): Promise<void> => {
    try {
      const deleted = await idempotencyService.cleanupExpiredKeys();
      const rateLimitDeleted = await rateLimiterService.cleanupExpired();
      logInfo('Scheduled cleanup completed', {
        idempotencyKeysDeleted: deleted,
        rateLimitRecordsDeleted: rateLimitDeleted,
      });
    } catch (error) {
      logInfo('Scheduled cleanup failed', { error });
    }
  };

  void runCleanup();

  cleanupTimer = setInterval(() => {
    void runCleanup();
  }, CLEANUP_INTERVAL_MS);

  cleanupTimer.unref();
}

export function stopIdempotencyCleanupJob(): void {
  if (cleanupTimer) {
    clearInterval(cleanupTimer);
    cleanupTimer = null;
  }
}
