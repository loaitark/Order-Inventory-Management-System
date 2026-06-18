import { logInfo } from '@utils/logger';
import {
  IdempotencyRepository,
  idempotencyRepository,
  StoredIdempotencyRecord,
} from '../repositories/idempotency.repository';

export type IdempotencyAcquireResult =
  | { type: 'cached'; response: unknown; statusCode: number }
  | { type: 'processing' }
  | { type: 'acquired' };

export class IdempotencyService {
  constructor(private readonly repository: IdempotencyRepository = idempotencyRepository) {}

  async checkKey(key: string): Promise<StoredIdempotencyRecord | null> {
    return this.repository.findByKey(key);
  }

  async acquireRequest(key: string): Promise<IdempotencyAcquireResult> {
    const state = await this.repository.acquireKey(key);

    if (state === 'cached') {
      const record = await this.repository.findByKey(key);
      if (record && !(record.response as Record<string, unknown>)._processing) {
        return { type: 'cached', response: record.response, statusCode: record.statusCode };
      }
    }

    if (state === 'processing') {
      const record = await this.repository.waitForResponse(key);
      if (record) {
        return { type: 'cached', response: record.response, statusCode: record.statusCode };
      }
      return { type: 'processing' };
    }

    return { type: 'acquired' };
  }

  async storeKey(key: string, response: unknown, statusCode: number): Promise<void> {
    await this.repository.storeResponse(key, response, statusCode);
  }

  async releaseKey(key: string): Promise<void> {
    await this.repository.releaseKey(key);
  }

  async cleanupExpiredKeys(): Promise<number> {
    const deleted = await this.repository.deleteExpiredKeys();
    if (deleted > 0) {
      logInfo('Expired idempotency keys cleaned up', { deleted });
    }
    return deleted;
  }
}

export const idempotencyService = new IdempotencyService();
