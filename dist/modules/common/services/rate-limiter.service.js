"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.rateLimiterService = exports.RateLimiterService = void 0;
const rate_limit_repository_1 = require("../repositories/rate-limit.repository");
class RateLimiterService {
    async checkLimit(identifier, endpoint, windowMs, maxRequests) {
        const record = await rate_limit_repository_1.rateLimitRepository.increment(identifier, endpoint, windowMs);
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
    async getRemainingRequests(identifier, endpoint, maxRequests) {
        const record = await rate_limit_repository_1.rateLimitRepository.get(identifier, endpoint);
        if (!record) {
            return maxRequests;
        }
        return Math.max(0, maxRequests - record.count);
    }
    async getResetTime(identifier, endpoint) {
        const record = await rate_limit_repository_1.rateLimitRepository.get(identifier, endpoint);
        return record?.resetTime ?? null;
    }
    async resetLimits(identifier, endpoint) {
        await rate_limit_repository_1.rateLimitRepository.reset(identifier, endpoint);
    }
    async cleanupExpired() {
        return rate_limit_repository_1.rateLimitRepository.cleanupExpired();
    }
}
exports.RateLimiterService = RateLimiterService;
exports.rateLimiterService = new RateLimiterService();
