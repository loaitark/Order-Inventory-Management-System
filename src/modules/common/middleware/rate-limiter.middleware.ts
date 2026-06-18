import { Request, Response, NextFunction, RequestHandler } from 'express';
import { orderRateLimitConfig } from '@config/index';
import { RateLimitError, RateLimitErrorCodes } from '@utils/errors';
import { logError, logWarn } from '@utils/logger';
import { rateLimiterService } from '../services/rate-limiter.service';

export interface RateLimiterOptions {
  windowMs?: number;
  maxRequests?: number;
  endpoint?: string;
}

function resolveClientIdentifier(req: Request): string {
  if (req.user?.id) {
    return req.user.id;
  }

  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0]?.trim() ?? req.ip ?? 'anonymous';
  }

  return req.ip ?? 'anonymous';
}

function setRateLimitHeaders(
  res: Response,
  limit: number,
  remaining: number,
  resetTime: number,
  retryAfter?: number,
): void {
  res.setHeader('X-RateLimit-Limit', String(limit));
  res.setHeader('X-RateLimit-Remaining', String(remaining));
  res.setHeader('X-RateLimit-Reset', String(Math.ceil(resetTime / 1000)));

  if (retryAfter !== undefined && retryAfter > 0) {
    res.setHeader('Retry-After', String(retryAfter));
  }
}

export function createRateLimiter(options: RateLimiterOptions = {}): RequestHandler {
  const windowMs = options.windowMs ?? orderRateLimitConfig.windowMs;
  const maxRequests = options.maxRequests ?? orderRateLimitConfig.maxRequests;
  const endpointKey = options.endpoint;

  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    if (!orderRateLimitConfig.enabled) {
      next();
      return;
    }

    const identifier = resolveClientIdentifier(req);
    const storageEndpoint = endpointKey ?? `${req.method}:${req.path}`;

    try {
      const result = await rateLimiterService.checkLimit(
        identifier,
        storageEndpoint,
        windowMs,
        maxRequests,
      );

      setRateLimitHeaders(res, result.limit, result.remaining, result.resetTime);

      if (!result.allowed) {
        setRateLimitHeaders(res, result.limit, 0, result.resetTime, result.retryAfter);
        next(
          new RateLimitError(
            'Too many requests',
            RateLimitErrorCodes.EXCEEDED,
            429,
            {
              limit: result.limit,
              remaining: 0,
              resetAt: new Date(result.resetTime).toISOString(),
              retryAfter: result.retryAfter,
            },
          ),
        );
        return;
      }

      next();
    } catch (error) {
      logError('Rate limit check failed, allowing request', error, {
        identifier,
        endpoint: storageEndpoint,
      });
      logWarn('Rate limiter fail-open activated', { identifier, endpoint: storageEndpoint });
      next();
    }
  };
}

export const orderCreateRateLimiter = createRateLimiter({
  windowMs: orderRateLimitConfig.windowMs,
  maxRequests: orderRateLimitConfig.maxRequests,
  endpoint: 'POST:/api/orders',
});
