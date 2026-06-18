import { rateLimitRepository } from '../repositories/rate-limit.repository';

export interface RateLimitCheckResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetTime: number;
  retryAfter: number;
}

export class RateLimiterService {
  async checkLimit(
    identifier: string,
    endpoint: string,
    windowMs: number,
    maxRequests: number,
  ): Promise<RateLimitCheckResult> {
    const record = await rateLimitRepository.increment(identifier, endpoint, windowMs);
    const allowed = record.count <= maxRequests;
    const remaining = Math.max(0, maxRequests - record.count);
    const retryAfter = allowed
      ? 0
      : Math.max(1, Math.ceil((record.resetTime - Date.now()) / 1000));

    return {
      allowed,
      limit: maxRequests,
      remaining,
      resetTime: record.resetTime,
      retryAfter,
    };
  }

  async getRemainingRequests(
    identifier: string,
    endpoint: string,
    maxRequests: number,
  ): Promise<number> {
    const record = await rateLimitRepository.get(identifier, endpoint);
    if (!record) {
      return maxRequests;
    }
    return Math.max(0, maxRequests - record.count);
  }

  async getResetTime(identifier: string, endpoint: string): Promise<number | null> {
    const record = await rateLimitRepository.get(identifier, endpoint);
    return record?.resetTime ?? null;
  }

  async resetLimits(identifier: string, endpoint: string): Promise<void> {
    await rateLimitRepository.reset(identifier, endpoint);
  }

  async cleanupExpired(): Promise<number> {
    return rateLimitRepository.cleanupExpired();
  }
}

export const rateLimiterService = new RateLimiterService();
