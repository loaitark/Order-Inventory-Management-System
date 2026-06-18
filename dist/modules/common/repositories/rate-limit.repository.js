"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.rateLimitRepository = void 0;
exports.getRateLimitRepository = getRateLimitRepository;
const redis_1 = require("../../../database/redis");
const index_1 = require("../../../config/index");
const logger_1 = require("../../../utils/logger");
function buildKey(identifier, endpoint) {
    return `ratelimit:${identifier}:${endpoint}`;
}
class MemoryRateLimitRepository {
    constructor() {
        this.store = new Map();
    }
    async increment(identifier, endpoint, windowMs) {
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
    async get(identifier, endpoint) {
        const key = buildKey(identifier, endpoint);
        const record = this.store.get(key);
        if (!record || record.resetTime <= Date.now()) {
            return null;
        }
        return record;
    }
    async reset(identifier, endpoint) {
        this.store.delete(buildKey(identifier, endpoint));
    }
    async cleanupExpired() {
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
class RedisRateLimitRepository {
    async increment(identifier, endpoint, windowMs) {
        const client = (0, redis_1.getRedisClient)();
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
    async get(identifier, endpoint) {
        const client = (0, redis_1.getRedisClient)();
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
    async reset(identifier, endpoint) {
        const client = (0, redis_1.getRedisClient)();
        if (client) {
            await client.del(buildKey(identifier, endpoint));
        }
    }
    async cleanupExpired() {
        return 0;
    }
}
const memoryRepository = new MemoryRateLimitRepository();
const redisRepository = new RedisRateLimitRepository();
function resolveStore() {
    const store = index_1.orderRateLimitConfig.store;
    if (store === 'redis' && (0, redis_1.getRedisClient)()) {
        return redisRepository;
    }
    if (store === 'redis') {
        (0, logger_1.logWarn)('Redis rate limit store requested but Redis is unavailable, using memory store');
    }
    return memoryRepository;
}
function getRateLimitRepository() {
    return resolveStore();
}
exports.rateLimitRepository = {
    increment: (...args) => resolveStore().increment(...args),
    get: (...args) => resolveStore().get(...args),
    reset: (...args) => resolveStore().reset(...args),
    cleanupExpired: () => resolveStore().cleanupExpired(),
};
