"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.orderCreateRateLimiter = void 0;
exports.createRateLimiter = createRateLimiter;
const index_1 = require("../../../config/index");
const errors_1 = require("../../../utils/errors");
const logger_1 = require("../../../utils/logger");
const rate_limiter_service_1 = require("../services/rate-limiter.service");
function resolveClientIdentifier(req) {
    if (req.user?.id) {
        return req.user.id;
    }
    const forwarded = req.headers['x-forwarded-for'];
    if (typeof forwarded === 'string' && forwarded.length > 0) {
        return forwarded.split(',')[0]?.trim() ?? req.ip ?? 'anonymous';
    }
    return req.ip ?? 'anonymous';
}
function setRateLimitHeaders(res, limit, remaining, resetTime, retryAfter) {
    res.setHeader('X-RateLimit-Limit', String(limit));
    res.setHeader('X-RateLimit-Remaining', String(remaining));
    res.setHeader('X-RateLimit-Reset', String(Math.ceil(resetTime / 1000)));
    if (retryAfter !== undefined && retryAfter > 0) {
        res.setHeader('Retry-After', String(retryAfter));
    }
}
function createRateLimiter(options = {}) {
    const windowMs = options.windowMs ?? index_1.orderRateLimitConfig.windowMs;
    const maxRequests = options.maxRequests ?? index_1.orderRateLimitConfig.maxRequests;
    const endpointKey = options.endpoint;
    return async (req, res, next) => {
        if (!index_1.orderRateLimitConfig.enabled) {
            next();
            return;
        }
        const identifier = resolveClientIdentifier(req);
        const storageEndpoint = endpointKey ?? `${req.method}:${req.path}`;
        try {
            const result = await rate_limiter_service_1.rateLimiterService.checkLimit(identifier, storageEndpoint, windowMs, maxRequests);
            setRateLimitHeaders(res, result.limit, result.remaining, result.resetTime);
            if (!result.allowed) {
                setRateLimitHeaders(res, result.limit, 0, result.resetTime, result.retryAfter);
                next(new errors_1.RateLimitError('Too many requests', errors_1.RateLimitErrorCodes.EXCEEDED, 429, {
                    limit: result.limit,
                    remaining: 0,
                    resetAt: new Date(result.resetTime).toISOString(),
                    retryAfter: result.retryAfter,
                }));
                return;
            }
            next();
        }
        catch (error) {
            (0, logger_1.logError)('Rate limit check failed, allowing request', error, {
                identifier,
                endpoint: storageEndpoint,
            });
            (0, logger_1.logWarn)('Rate limiter fail-open activated', { identifier, endpoint: storageEndpoint });
            next();
        }
    };
}
exports.orderCreateRateLimiter = createRateLimiter({
    windowMs: index_1.orderRateLimitConfig.windowMs,
    maxRequests: index_1.orderRateLimitConfig.maxRequests,
    endpoint: 'POST:/api/orders',
});
