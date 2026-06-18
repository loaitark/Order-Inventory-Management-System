import { RequestHandler } from 'express';
import { createRateLimiter, RateLimiterOptions } from '../middleware/rate-limiter.middleware';

/**
 * Factory for attaching rate limiting to route handlers.
 * Usage: router.post('/path', rateLimit({ maxRequests: 50 }), handler)
 */
export function rateLimit(options: RateLimiterOptions = {}): RequestHandler {
  return createRateLimiter(options);
}
