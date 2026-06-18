import { ZodError } from 'zod';
import { Prisma } from '@prisma/client';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly isOperational: boolean;
  public readonly details?: unknown;

  constructor(
    message: string,
    statusCode: number = 500,
    isOperational: boolean = true,
    details?: unknown,
  ) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    this.details = details;
    Object.setPrototypeOf(this, AppError.prototype);
    Error.captureStackTrace(this, this.constructor);
  }
}

export class ValidationError extends AppError {
  constructor(message: string = 'Validation failed', details?: unknown) {
    super(message, 400, true, details);
    Object.setPrototypeOf(this, ValidationError.prototype);
  }
}

export class NotFoundError extends AppError {
  constructor(message: string = 'Resource not found') {
    super(message, 404, true);
    Object.setPrototypeOf(this, NotFoundError.prototype);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message: string = 'Unauthorized') {
    super(message, 401, true);
    Object.setPrototypeOf(this, UnauthorizedError.prototype);
  }
}

export class ForbiddenError extends AppError {
  constructor(message: string = 'Forbidden') {
    super(message, 403, true);
    Object.setPrototypeOf(this, ForbiddenError.prototype);
  }
}

export class ConflictError extends AppError {
  constructor(message: string = 'Conflict') {
    super(message, 409, true);
    Object.setPrototypeOf(this, ConflictError.prototype);
  }
}

export class QueueError extends AppError {
  constructor(message: string = 'Queue operation failed', details?: unknown) {
    super(message, 500, true, details);
    Object.setPrototypeOf(this, QueueError.prototype);
  }
}

export const AuthErrorCodes = {
  INVALID_CREDENTIALS: 'AUTH_001',
  TOKEN_EXPIRED: 'AUTH_002',
  INVALID_TOKEN_FORMAT: 'AUTH_003',
  EMAIL_ALREADY_EXISTS: 'AUTH_004',
  USER_NOT_FOUND: 'AUTH_005',
  PASSWORD_MISMATCH: 'AUTH_006',
  REFRESH_TOKEN_INVALID: 'AUTH_007',
  UNAUTHORIZED_ACCESS: 'AUTH_008',
  MISSING_AUTHORIZATION: 'AUTH_009',
} as const;

export type AuthErrorCode = (typeof AuthErrorCodes)[keyof typeof AuthErrorCodes];

export class AuthError extends AppError {
  public readonly errorCode: AuthErrorCode;

  constructor(
    message: string,
    errorCode: AuthErrorCode,
    statusCode: number = 401,
    details?: unknown,
  ) {
    super(message, statusCode, true, details);
    this.errorCode = errorCode;
    Object.setPrototypeOf(this, AuthError.prototype);
  }
}

export interface AuthErrorResponse {
  success: false;
  message: string;
  error: {
    code: AuthErrorCode;
    details?: unknown;
  };
}

export const ProductErrorCodes = {
  PRODUCT_NOT_FOUND: 'PROD_001',
  PRODUCT_ALREADY_DELETED: 'PROD_002',
  DUPLICATE_SKU: 'PROD_003',
  INVALID_PRICE: 'PROD_004',
  INVALID_STOCK: 'PROD_005',
  CANNOT_HARD_DELETE: 'PROD_006',
} as const;

export type ProductErrorCode = (typeof ProductErrorCodes)[keyof typeof ProductErrorCodes];

export class ProductError extends AppError {
  public readonly errorCode: ProductErrorCode;

  constructor(
    message: string,
    errorCode: ProductErrorCode,
    statusCode: number = 400,
    details?: unknown,
  ) {
    super(message, statusCode, true, details);
    this.errorCode = errorCode;
    Object.setPrototypeOf(this, ProductError.prototype);
  }
}

export interface ProductErrorResponse {
  success: false;
  message: string;
  error: {
    code: ProductErrorCode;
    details?: unknown;
  };
}

export const OrderErrorCodes = {
  INSUFFICIENT_STOCK: 'ORD_001',
  PRODUCT_NOT_FOUND: 'ORD_002',
  ORDER_NOT_FOUND: 'ORD_003',
  INVALID_STATUS_TRANSITION: 'ORD_004',
  DUPLICATE_ORDER: 'ORD_005',
  STOCK_CONFLICT: 'ORD_006',
  INVALID_ITEMS: 'ORD_007',
  MISSING_IDEMPOTENCY_KEY: 'ORD_008',
} as const;

export const IdempotencyErrorCodes = {
  MISSING_KEY: 'IDEMP_001',
  INVALID_KEY: 'IDEMP_002',
  STORAGE_ERROR: 'IDEMP_003',
  DUPLICATE_PROCESSING: 'IDEMP_004',
} as const;

export type IdempotencyErrorCode =
  (typeof IdempotencyErrorCodes)[keyof typeof IdempotencyErrorCodes];

export class IdempotencyError extends AppError {
  public readonly errorCode: IdempotencyErrorCode;

  constructor(
    message: string,
    errorCode: IdempotencyErrorCode,
    statusCode: number = 400,
    details?: unknown,
  ) {
    super(message, statusCode, true, details);
    this.errorCode = errorCode;
    Object.setPrototypeOf(this, IdempotencyError.prototype);
  }
}

export interface IdempotencyErrorResponse {
  success: false;
  message: string;
  error: {
    code: IdempotencyErrorCode;
    details?: unknown;
  };
}

export const RateLimitErrorCodes = {
  EXCEEDED: 'RATE_001',
} as const;

export type RateLimitErrorCode = (typeof RateLimitErrorCodes)[keyof typeof RateLimitErrorCodes];

export class RateLimitError extends AppError {
  public readonly errorCode: RateLimitErrorCode;

  constructor(
    message: string,
    errorCode: RateLimitErrorCode,
    statusCode: number = 429,
    details?: unknown,
  ) {
    super(message, statusCode, true, details);
    this.errorCode = errorCode;
    Object.setPrototypeOf(this, RateLimitError.prototype);
  }
}

export interface RateLimitErrorResponse {
  success: false;
  message: string;
  error: {
    code: RateLimitErrorCode;
    details?: unknown;
  };
}

export type OrderErrorCode = (typeof OrderErrorCodes)[keyof typeof OrderErrorCodes];

export class OrderError extends AppError {
  public readonly errorCode: OrderErrorCode;

  constructor(
    message: string,
    errorCode: OrderErrorCode,
    statusCode: number = 400,
    details?: unknown,
  ) {
    super(message, statusCode, true, details);
    this.errorCode = errorCode;
    Object.setPrototypeOf(this, OrderError.prototype);
  }
}

export interface OrderErrorResponse {
  success: false;
  message: string;
  error: {
    code: OrderErrorCode;
    details?: unknown;
  };
}

export interface ErrorResponse {
  success: false;
  error: {
    message: string;
    code: string;
    statusCode: number;
    details?: unknown;
    correlationId?: string;
  };
}

export function formatErrorResponse(
  error: unknown,
  correlationId?: string,
): {
  statusCode: number;
  body:
    | ErrorResponse
    | AuthErrorResponse
    | ProductErrorResponse
    | OrderErrorResponse
    | IdempotencyErrorResponse
    | RateLimitErrorResponse;
} {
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

  if (error instanceof ZodError) {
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

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    return formatPrismaError(error, correlationId);
  }

  if (error instanceof Prisma.PrismaClientValidationError) {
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

function formatPrismaError(
  error: Prisma.PrismaClientKnownRequestError,
  correlationId?: string,
): { statusCode: number; body: ErrorResponse } {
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
