import { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { formatErrorResponse, NotFoundError } from '@utils/errors';
import { logError } from '@utils/logger';

declare global {
  namespace Express {
    interface Request {
      correlationId: string;
    }
  }
}


export function correlationIdMiddleware(req: Request, res: Response, next: NextFunction): void {
  const correlationId =
    (req.headers['x-correlation-id'] as string) ||
    (req.headers['x-request-id'] as string) ||
    uuidv4();

  req.correlationId = correlationId;
  res.setHeader('X-Correlation-Id', correlationId);
  next();
}


export function notFoundHandler(req: Request, res: Response): void {
  const { statusCode, body } = formatErrorResponse(
    new NotFoundError(`Route ${req.method} ${req.path} not found`),
    req.correlationId,
  );

  res.status(statusCode).json(body);
}


export function globalErrorHandler(
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const { statusCode, body } = formatErrorResponse(err, req.correlationId);

  if (statusCode >= 500) {
    logError('Unhandled server error', err, { correlationId: req.correlationId });
  }

  res.status(statusCode).json(body);
}
