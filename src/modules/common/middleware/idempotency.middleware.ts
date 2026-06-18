import { Request, Response, NextFunction } from 'express';
import { idempotencyConfig } from '@config/index';
import { IdempotencyError, IdempotencyErrorCodes } from '@utils/errors';
import { logError } from '@utils/logger';
import { idempotencyService } from '../services/idempotency.service';

declare global {
  namespace Express {
    interface Request {
      idempotencyKey?: string;
      idempotencyAcquired?: boolean;
    }
  }
}

function extractIdempotencyKey(req: Request): string | null {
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

function attachResponseCapture(
  req: Request,
  res: Response,
  key: string,
): void {
  const originalJson = res.json.bind(res);
  let capturedBody: unknown;

  res.json = function jsonOverride(body: unknown) {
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
          await idempotencyService.storeKey(key, capturedBody, res.statusCode);
        } else {
          await idempotencyService.releaseKey(key);
        }
      } catch (error) {
        logError('Failed to finalize idempotency key', error, { key });
      }
    })();
  });
}

export async function idempotencyMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  if (!idempotencyConfig.enabled) {
    next();
    return;
  }

  const key = extractIdempotencyKey(req);

  if (!key) {
    next(
      new IdempotencyError(
        'Idempotency key required',
        IdempotencyErrorCodes.MISSING_KEY,
        400,
        'x-idempotency-key header is required for this endpoint',
      ),
    );
    return;
  }

  if (key.length > 255) {
    next(
      new IdempotencyError(
        'Invalid idempotency key',
        IdempotencyErrorCodes.INVALID_KEY,
        400,
        'Idempotency key must be a non-empty string',
      ),
    );
    return;
  }

  req.idempotencyKey = key;

  try {
    const result = await idempotencyService.acquireRequest(key);

    if (result.type === 'cached') {
      res.setHeader('X-Idempotent-Replayed', 'true');
      res.status(result.statusCode).json(result.response);
      return;
    }

    if (result.type === 'processing') {
      next(
        new IdempotencyError(
          'Duplicate request is still processing',
          IdempotencyErrorCodes.DUPLICATE_PROCESSING,
          409,
          'Retry the request with the same idempotency key shortly',
        ),
      );
      return;
    }

    req.idempotencyAcquired = true;
    attachResponseCapture(req, res, key);
    next();
  } catch (error) {
    logError('Idempotency storage error', error, { key });
    next(
      new IdempotencyError(
        'Idempotency check failed',
        IdempotencyErrorCodes.STORAGE_ERROR,
        500,
        'Unable to process idempotency key',
      ),
    );
  }
}
