"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.rateLimit = rateLimit;
const rate_limiter_middleware_1 = require("../middleware/rate-limiter.middleware");
/**
 * Factory for attaching rate limiting to route handlers.
 * Usage: router.post('/path', rateLimit({ maxRequests: 50 }), handler)
 */
function rateLimit(options = {}) {
    return (0, rate_limiter_middleware_1.createRateLimiter)(options);
}
