"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.idempotencyMiddleware = idempotencyMiddleware;
const index_1 = require("../../../config/index");
const errors_1 = require("../../../utils/errors");
const logger_1 = require("../../../utils/logger");
const idempotency_service_1 = require("../services/idempotency.service");
function extractIdempotencyKey(req) {
    const header = req.headers['x-idempotency-key'];
    if (!header) {
        return null;
    }
    if (Array.isArray(header)) {
        const value = header[0]?.trim();
        return value && value.length > 0 ? value : null;
    }
    const value = header.trim();
    return value.length > 0 ? value : null;
}
function attachResponseCapture(req, res, key) {
    const originalJson = res.json.bind(res);
    let capturedBody;
    res.json = function jsonOverride(body) {
        capturedBody = body;
        return originalJson(body);
    };
    res.on('finish', () => {
        void (async () => {
            if (!req.idempotencyAcquired) {
                return;
            }
            try {
                if (res.statusCode >= 200 && res.statusCode < 300 && capturedBody !== undefined) {
                    await idempotency_service_1.idempotencyService.storeKey(key, capturedBody, res.statusCode);
                }
                else {
                    await idempotency_service_1.idempotencyService.releaseKey(key);
                }
            }
            catch (error) {
                (0, logger_1.logError)('Failed to finalize idempotency key', error, { key });
            }
        })();
    });
}
async function idempotencyMiddleware(req, res, next) {
    if (!index_1.idempotencyConfig.enabled) {
        next();
        return;
    }
    const key = extractIdempotencyKey(req);
    if (!key) {
        next(new errors_1.IdempotencyError('Idempotency key required', errors_1.IdempotencyErrorCodes.MISSING_KEY, 400, 'x-idempotency-key header is required for this endpoint'));
        return;
    }
    if (key.length > 255) {
        next(new errors_1.IdempotencyError('Invalid idempotency key', errors_1.IdempotencyErrorCodes.INVALID_KEY, 400, 'Idempotency key must be a non-empty string'));
        return;
    }
    req.idempotencyKey = key;
    try {
        const result = await idempotency_service_1.idempotencyService.acquireRequest(key);
        if (result.type === 'cached') {
            res.setHeader('X-Idempotent-Replayed', 'true');
            res.status(result.statusCode).json(result.response);
            return;
        }
        if (result.type === 'processing') {
            next(new errors_1.IdempotencyError('Duplicate request is still processing', errors_1.IdempotencyErrorCodes.DUPLICATE_PROCESSING, 409, 'Retry the request with the same idempotency key shortly'));
            return;
        }
        req.idempotencyAcquired = true;
        attachResponseCapture(req, res, key);
        next();
    }
    catch (error) {
        (0, logger_1.logError)('Idempotency storage error', error, { key });
        next(new errors_1.IdempotencyError('Idempotency check failed', errors_1.IdempotencyErrorCodes.STORAGE_ERROR, 500, 'Unable to process idempotency key'));
    }
}
