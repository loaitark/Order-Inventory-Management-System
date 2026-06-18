import { Prisma } from '@prisma/client';
import { prisma } from '@database/client';
import { idempotencyConfig } from '@config/index';
import { logDebug } from '@utils/logger';

const PROCESSING_MARKER = { _processing: true };

export interface StoredIdempotencyRecord {
  response: unknown;
  statusCode: number;
}

export class IdempotencyRepository {
  private getExpiresAt(): Date {
    return new Date(Date.now() + idempotencyConfig.ttlSeconds * 1000);
  }

  async findByKey(key: string): Promise<StoredIdempotencyRecord | null> {
    const record = await prisma.idempotencyKey.findUnique({ where: { key } });

    if (!record) {
      return null;
    }

    if (record.expiresAt < new Date()) {
      await prisma.idempotencyKey.delete({ where: { key } }).catch(() => undefined);
      return null;
    }

    const response = record.response as Record<string, unknown>;
    if (response._processing === true) {
      return { response: PROCESSING_MARKER, statusCode: record.statusCode };
    }

    logDebug('Idempotency key hit', { key });
    return { response: record.response, statusCode: record.statusCode };
  }

  async acquireKey(key: string): Promise<'acquired' | 'processing' | 'cached'> {
    const existing = await this.findByKey(key);
    if (existing) {
      const response = existing.response as Record<string, unknown>;
      if (response._processing === true) {
        return 'processing';
      }
      return 'cached';
    }

    try {
      await prisma.idempotencyKey.create({
        data: {
          key,
          response: PROCESSING_MARKER as Prisma.InputJsonValue,
          statusCode: 202,
          expiresAt: this.getExpiresAt(),
        },
      });
      return 'acquired';
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        return 'processing';
      }
      throw error;
    }
  }

  async storeResponse(key: string, response: unknown, statusCode: number): Promise<void> {
    await prisma.idempotencyKey.update({
      where: { key },
      data: {
        response: response as Prisma.InputJsonValue,
        statusCode,
        expiresAt: this.getExpiresAt(),
      },
    });

    logDebug('Idempotency response stored', { key, statusCode });
  }

  async releaseKey(key: string): Promise<void> {
    await prisma.idempotencyKey.delete({ where: { key } }).catch(() => undefined);
  }

  async waitForResponse(
    key: string,
    maxAttempts = 20,
    delayMs = 100,
  ): Promise<StoredIdempotencyRecord | null> {
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const record = await prisma.idempotencyKey.findUnique({ where: { key } });
      if (!record) {
        return null;
      }

      const response = record.response as Record<string, unknown>;
      if (response._processing !== true) {
        return { response: record.response, statusCode: record.statusCode };
      }

      await sleep(delayMs);
    }

    return null;
  }

  async deleteExpiredKeys(): Promise<number> {
    const result = await prisma.idempotencyKey.deleteMany({
      where: { expiresAt: { lt: new Date() } },
    });
    return result.count;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export const idempotencyRepository = new IdempotencyRepository();
