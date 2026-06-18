"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.OrderError = exports.RateLimitError = exports.RateLimitErrorCodes = exports.IdempotencyError = exports.IdempotencyErrorCodes = exports.OrderErrorCodes = exports.ProductError = exports.ProductErrorCodes = exports.AuthError = exports.AuthErrorCodes = exports.QueueError = exports.ConflictError = exports.ForbiddenError = exports.UnauthorizedError = exports.NotFoundError = exports.ValidationError = exports.AppError = void 0;
exports.formatErrorResponse = formatErrorResponse;
const zod_1 = require("zod");
const client_1 = require("@prisma/client");
class AppError extends Error {
    constructor(message, statusCode = 500, isOperational = true, details) {
        super(message);
        this.statusCode = statusCode;
        this.isOperational = isOperational;
        this.details = details;
        Object.setPrototypeOf(this, AppError.prototype);
        Error.captureStackTrace(this, this.constructor);
    }
}
exports.AppError = AppError;
class ValidationError extends AppError {
    constructor(message = 'Validation failed', details) {
        super(message, 400, true, details);
        Object.setPrototypeOf(this, ValidationError.prototype);
    }
}
exports.ValidationError = ValidationError;
class NotFoundError extends AppError {
    constructor(message = 'Resource not found') {
        super(message, 404, true);
        Object.setPrototypeOf(this, NotFoundError.prototype);
    }
}
exports.NotFoundError = NotFoundError;
class UnauthorizedError extends AppError {
    constructor(message = 'Unauthorized') {
        super(message, 401, true);
        Object.setPrototypeOf(this, UnauthorizedError.prototype);
    }
}
exports.UnauthorizedError = UnauthorizedError;
class ForbiddenError extends AppError {
    constructor(message = 'Forbidden') {
        super(message, 403, true);
        Object.setPrototypeOf(this, ForbiddenError.prototype);
    }
}
exports.ForbiddenError = ForbiddenError;
class ConflictError extends AppError {
    constructor(message = 'Conflict') {
        super(message, 409, true);
        Object.setPrototypeOf(this, ConflictError.prototype);
    }
}
exports.ConflictError = ConflictError;
class QueueError extends AppError {
    constructor(message = 'Queue operation failed', details) {
        super(message, 500, true, details);
        Object.setPrototypeOf(this, QueueError.prototype);
    }
}
exports.QueueError = QueueError;
exports.AuthErrorCodes = {
    INVALID_CREDENTIALS: 'AUTH_001',
    TOKEN_EXPIRED: 'AUTH_002',
    INVALID_TOKEN_FORMAT: 'AUTH_003',
    EMAIL_ALREADY_EXISTS: 'AUTH_004',
    USER_NOT_FOUND: 'AUTH_005',
    PASSWORD_MISMATCH: 'AUTH_006',
    REFRESH_TOKEN_INVALID: 'AUTH_007',
    UNAUTHORIZED_ACCESS: 'AUTH_008',
    MISSING_AUTHORIZATION: 'AUTH_009',
};
class AuthError extends AppError {
    constructor(message, errorCode, statusCode = 401, details) {
        super(message, statusCode, true, details);
        this.errorCode = errorCode;
        Object.setPrototypeOf(this, AuthError.prototype);
    }
}
exports.AuthError = AuthError;
exports.ProductErrorCodes = {
    PRODUCT_NOT_FOUND: 'PROD_001',
    PRODUCT_ALREADY_DELETED: 'PROD_002',
    DUPLICATE_SKU: 'PROD_003',
    INVALID_PRICE: 'PROD_004',
    INVALID_STOCK: 'PROD_005',
    CANNOT_HARD_DELETE: 'PROD_006',
};
class ProductError extends AppError {
    constructor(message, errorCode, statusCode = 400, details) {
        super(message, statusCode, true, details);
        this.errorCode = errorCode;
        Object.setPrototypeOf(this, ProductError.prototype);
    }
}
exports.ProductError = ProductError;
exports.OrderErrorCodes = {
    INSUFFICIENT_STOCK: 'ORD_001',
    PRODUCT_NOT_FOUND: 'ORD_002',
    ORDER_NOT_FOUND: 'ORD_003',
    INVALID_STATUS_TRANSITION: 'ORD_004',
    DUPLICATE_ORDER: 'ORD_005',
    STOCK_CONFLICT: 'ORD_006',
    INVALID_ITEMS: 'ORD_007',
    MISSING_IDEMPOTENCY_KEY: 'ORD_008',
};
exports.IdempotencyErrorCodes = {
    MISSING_KEY: 'IDEMP_001',
    INVALID_KEY: 'IDEMP_002',
    STORAGE_ERROR: 'IDEMP_003',
    DUPLICATE_PROCESSING: 'IDEMP_004',
};
class IdempotencyError extends AppError {
    constructor(message, errorCode, statusCode = 400, details) {
        super(message, statusCode, true, details);
        this.errorCode = errorCode;
        Object.setPrototypeOf(this, IdempotencyError.prototype);
    }
}
exports.IdempotencyError = IdempotencyError;
exports.RateLimitErrorCodes = {
    EXCEEDED: 'RATE_001',
};
class RateLimitError extends AppError {
    constructor(message, errorCode, statusCode = 429, details) {
        super(message, statusCode, true, details);
        this.errorCode = errorCode;
        Object.setPrototypeOf(this, RateLimitError.prototype);
    }
}
exports.RateLimitError = RateLimitError;
class OrderError extends AppError {
    constructor(message, errorCode, statusCode = 400, details) {
        super(message, statusCode, true, details);
        this.errorCode = errorCode;
        Object.setPrototypeOf(this, OrderError.prototype);
    }
}
exports.OrderError = OrderError;
function formatErrorResponse(error, correlationId) {
    if (error instanceof AuthError) {
        return {
            statusCode: error.statusCode,
            body: {
                success: false,
                message: error.message,
                error: {
                    code: error.errorCode,
                    details: error.details,
                },
            },
        };
    }
    if (error instanceof ProductError) {
        return {
            statusCode: error.statusCode,
            body: {
                success: false,
                message: error.message,
                error: {
                    code: error.errorCode,
                    details: error.details,
                },
            },
        };
    }
    if (error instanceof OrderError) {
        return {
            statusCode: error.statusCode,
            body: {
                success: false,
                message: error.message,
                error: {
                    code: error.errorCode,
                    details: error.details,
                },
            },
        };
    }
    if (error instanceof IdempotencyError) {
        return {
            statusCode: error.statusCode,
            body: {
                success: false,
                message: error.message,
                error: {
                    code: error.errorCode,
                    details: error.details,
                },
            },
        };
    }
    if (error instanceof RateLimitError) {
        return {
            statusCode: error.statusCode,
            body: {
                success: false,
                message: error.message,
                error: {
                    code: error.errorCode,
                    details: error.details,
                },
            },
        };
    }
    if (error instanceof AppError) {
        return {
            statusCode: error.statusCode,
            body: {
                success: false,
                error: {
                    message: error.message,
                    code: error.constructor.name,
                    statusCode: error.statusCode,
                    details: error.details,
                    correlationId,
                },
            },
        };
    }
    if (error instanceof zod_1.ZodError) {
        return {
            statusCode: 400,
            body: {
                success: false,
                error: {
                    message: 'Validation failed',
                    code: 'ValidationError',
                    statusCode: 400,
                    details: error.flatten().fieldErrors,
                    correlationId,
                },
            },
        };
    }
    if (error instanceof client_1.Prisma.PrismaClientKnownRequestError) {
        return formatPrismaError(error, correlationId);
    }
    if (error instanceof client_1.Prisma.PrismaClientValidationError) {
        return {
            statusCode: 400,
            body: {
                success: false,
                error: {
                    message: 'Database validation error',
                    code: 'DatabaseValidationError',
                    statusCode: 400,
                    correlationId,
                },
            },
        };
    }
    const message = error instanceof Error ? error.message : 'Internal server error';
    return {
        statusCode: 500,
        body: {
            success: false,
            error: {
                message,
                code: 'InternalServerError',
                statusCode: 500,
                correlationId,
            },
        },
    };
}
function formatPrismaError(error, correlationId) {
    switch (error.code) {
        case 'P2002':
            return {
                statusCode: 409,
                body: {
                    success: false,
                    error: {
                        message: 'A record with this value already exists',
                        code: 'UniqueConstraintViolation',
                        statusCode: 409,
                        details: { fields: error.meta?.target },
                        correlationId,
                    },
                },
            };
        case 'P2025':
            return {
                statusCode: 404,
                body: {
                    success: false,
                    error: {
                        message: 'Record not found',
                        code: 'NotFoundError',
                        statusCode: 404,
                        correlationId,
                    },
                },
            };
        default:
            return {
                statusCode: 500,
                body: {
                    success: false,
                    error: {
                        message: 'Database error',
                        code: 'DatabaseError',
                        statusCode: 500,
                        details: { prismaCode: error.code },
                        correlationId,
                    },
                },
            };
    }
}
