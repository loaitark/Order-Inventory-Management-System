"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.idempotencyRepository = exports.IdempotencyRepository = void 0;
const client_1 = require("@prisma/client");
const client_2 = require("../../../database/client");
const index_1 = require("../../../config/index");
const logger_1 = require("../../../utils/logger");
const PROCESSING_MARKER = { _processing: true };
class IdempotencyRepository {
    getExpiresAt() {
        return new Date(Date.now() + index_1.idempotencyConfig.ttlSeconds * 1000);
    }
    async findByKey(key) {
        const record = await client_2.prisma.idempotencyKey.findUnique({ where: { key } });
        if (!record) {
            return null;
        }
        if (record.expiresAt < new Date()) {
            await client_2.prisma.idempotencyKey.delete({ where: { key } }).catch(() => undefined);
            return null;
        }
        const response = record.response;
        if (response._processing === true) {
            return { response: PROCESSING_MARKER, statusCode: record.statusCode };
        }
        (0, logger_1.logDebug)('Idempotency key hit', { key });
        return { response: record.response, statusCode: record.statusCode };
    }
    async acquireKey(key) {
        const existing = await this.findByKey(key);
        if (existing) {
            const response = existing.response;
            if (response._processing === true) {
                return 'processing';
            }
            return 'cached';
        }
        try {
            await client_2.prisma.idempotencyKey.create({
                data: {
                    key,
                    response: PROCESSING_MARKER,
                    statusCode: 202,
                    expiresAt: this.getExpiresAt(),
                },
            });
            return 'acquired';
        }
        catch (error) {
            if (error instanceof client_1.Prisma.PrismaClientKnownRequestError &&
                error.code === 'P2002') {
                return 'processing';
            }
            throw error;
        }
    }
    async storeResponse(key, response, statusCode) {
        await client_2.prisma.idempotencyKey.update({
            where: { key },
            data: {
                response: response,
                statusCode,
                expiresAt: this.getExpiresAt(),
            },
        });
        (0, logger_1.logDebug)('Idempotency response stored', { key, statusCode });
    }
    async releaseKey(key) {
        await client_2.prisma.idempotencyKey.delete({ where: { key } }).catch(() => undefined);
    }
    async waitForResponse(key, maxAttempts = 20, delayMs = 100) {
        for (let attempt = 0; attempt < maxAttempts; attempt++) {
            const record = await client_2.prisma.idempotencyKey.findUnique({ where: { key } });
            if (!record) {
                return null;
            }
            const response = record.response;
            if (response._processing !== true) {
                return { response: record.response, statusCode: record.statusCode };
            }
            await sleep(delayMs);
        }
        return null;
    }
    async deleteExpiredKeys() {
        const result = await client_2.prisma.idempotencyKey.deleteMany({
            where: { expiresAt: { lt: new Date() } },
        });
        return result.count;
    }
}
exports.IdempotencyRepository = IdempotencyRepository;
function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}
exports.idempotencyRepository = new IdempotencyRepository();
