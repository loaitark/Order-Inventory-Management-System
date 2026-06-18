"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.idempotencyService = exports.IdempotencyService = void 0;
const logger_1 = require("../../../utils/logger");
const idempotency_repository_1 = require("../repositories/idempotency.repository");
class IdempotencyService {
    constructor(repository = idempotency_repository_1.idempotencyRepository) {
        this.repository = repository;
    }
    async checkKey(key) {
        return this.repository.findByKey(key);
    }
    async acquireRequest(key) {
        const state = await this.repository.acquireKey(key);
        if (state === 'cached') {
            const record = await this.repository.findByKey(key);
            if (record && !record.response._processing) {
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
    async storeKey(key, response, statusCode) {
        await this.repository.storeResponse(key, response, statusCode);
    }
    async releaseKey(key) {
        await this.repository.releaseKey(key);
    }
    async cleanupExpiredKeys() {
        const deleted = await this.repository.deleteExpiredKeys();
        if (deleted > 0) {
            (0, logger_1.logInfo)('Expired idempotency keys cleaned up', { deleted });
        }
        return deleted;
    }
}
exports.IdempotencyService = IdempotencyService;
exports.idempotencyService = new IdempotencyService();
