"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireIdempotencyKey = requireIdempotencyKey;
const errors_1 = require("../../../utils/errors");
function requireIdempotencyKey(req, _res, next) {
    const header = req.headers['x-idempotency-key'];
    if (!header || typeof header !== 'string' || header.trim().length === 0) {
        next(new errors_1.OrderError('x-idempotency-key header is required', errors_1.OrderErrorCodes.MISSING_IDEMPOTENCY_KEY, 400));
        return;
    }
    req.idempotencyKey = header.trim();
    next();
}
