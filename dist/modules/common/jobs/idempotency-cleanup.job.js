"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.startIdempotencyCleanupJob = startIdempotencyCleanupJob;
exports.stopIdempotencyCleanupJob = stopIdempotencyCleanupJob;
const idempotency_service_1 = require("../services/idempotency.service");
const rate_limiter_service_1 = require("../services/rate-limiter.service");
const logger_1 = require("../../../utils/logger");
const CLEANUP_INTERVAL_MS = 24 * 60 * 60 * 1000;
let cleanupTimer = null;
function startIdempotencyCleanupJob() {
    if (cleanupTimer) {
        return;
    }
    const runCleanup = async () => {
        try {
            const deleted = await idempotency_service_1.idempotencyService.cleanupExpiredKeys();
            const rateLimitDeleted = await rate_limiter_service_1.rateLimiterService.cleanupExpired();
            (0, logger_1.logInfo)('Scheduled cleanup completed', {
                idempotencyKeysDeleted: deleted,
                rateLimitRecordsDeleted: rateLimitDeleted,
            });
        }
        catch (error) {
            (0, logger_1.logInfo)('Scheduled cleanup failed', { error });
        }
    };
    void runCleanup();
    cleanupTimer = setInterval(() => {
        void runCleanup();
    }, CLEANUP_INTERVAL_MS);
    cleanupTimer.unref();
}
function stopIdempotencyCleanupJob() {
    if (cleanupTimer) {
        clearInterval(cleanupTimer);
        cleanupTimer = null;
    }
}
