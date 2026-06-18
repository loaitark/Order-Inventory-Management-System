import { Request, Response, NextFunction } from 'express';
import { AuthError, AuthErrorCodes } from '@utils/errors';
import { logWarn } from '@utils/logger';
import { tokenService } from '../services/token.service';
import { authService } from '../services/auth.service';

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
      };
    }
  }
}

function extractBearerToken(authHeader: string | undefined): string | null {
  if (!authHeader) {
    return null;
  }

  const parts = authHeader.split(' ');
  if (parts.length !== 2 || parts[0] !== 'Bearer' || !parts[1]) {
    return null;
  }

  return parts[1];
}

export async function authGuard(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const token = extractBearerToken(req.headers.authorization);

    if (!token) {
      logWarn('Missing authorization header', {
        ip: req.ip,
        userAgent: req.headers['user-agent'],
        correlationId: req.correlationId,
      });
      throw new AuthError(
        'Missing authorization header',
        AuthErrorCodes.MISSING_AUTHORIZATION,
        401,
      );
    }

    const decoded = await tokenService.verifyAccessToken(token);
    const user = await authService.getCurrentUser(decoded.sub);

    if (!user) {
      throw new AuthError('User not found', AuthErrorCodes.USER_NOT_FOUND, 401);
    }

    req.user = { id: user.id, email: user.email };
    next();
  } catch (error) {
    next(error);
  }
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const token = extractBearerToken(req.headers.authorization);

    if (!token) {
      next();
      return;
    }

    const decoded = await tokenService.verifyAccessToken(token);
    const user = await authService.getCurrentUser(decoded.sub);

    if (user) {
      req.user = { id: user.id, email: user.email };
    }

    next();
  } catch {
    next();
  }
}

export function getAuthContext(req: Request) {
  return {
    ip: req.ip,
    userAgent: req.headers['user-agent'],
  };
}
