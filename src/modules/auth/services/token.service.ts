import jwt, { JsonWebTokenError, TokenExpiredError } from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { jwtConfig } from '@config/index';
import { logDebug, logWarn } from '@utils/logger';
import { AuthError, AuthErrorCodes } from '@utils/errors';
import { DecodedToken } from '../dto/auth.dto';
import { UserEntity } from '../entities/user.entity';

export class TokenService {
  generateAccessToken(user: UserEntity): string {
    const token = jwt.sign(
      { sub: user.id, email: user.email, jti: uuidv4() },
      jwtConfig.accessSecret,
      {
        expiresIn: jwtConfig.accessExpiry as jwt.SignOptions['expiresIn'],
      },
    );

    logDebug('Access token generated', { userId: user.id });
    return token;
  }

  generateRefreshToken(user: UserEntity): string {
    const token = jwt.sign(
      { sub: user.id, email: user.email, jti: uuidv4() },
      jwtConfig.refreshSecret,
      {
        expiresIn: jwtConfig.refreshExpiry as jwt.SignOptions['expiresIn'],
      },
    );

    logDebug('Refresh token generated', { userId: user.id });
    return token;
  }

  async verifyAccessToken(token: string): Promise<DecodedToken> {
    try {
      const decoded = jwt.verify(token, jwtConfig.accessSecret) as DecodedToken;
      return decoded;
    } catch (error) {
      if (error instanceof TokenExpiredError) {
        logWarn('Access token expired');
        throw new AuthError('Token expired', AuthErrorCodes.TOKEN_EXPIRED, 403);
      }
      if (error instanceof JsonWebTokenError) {
        logWarn('Invalid access token format');
        throw new AuthError('Invalid token format', AuthErrorCodes.INVALID_TOKEN_FORMAT, 401);
      }
      throw error;
    }
  }

  async verifyRefreshToken(token: string): Promise<DecodedToken> {
    try {
      const decoded = jwt.verify(token, jwtConfig.refreshSecret) as DecodedToken;
      return decoded;
    } catch (error) {
      if (error instanceof TokenExpiredError) {
        logWarn('Refresh token expired');
        throw new AuthError(
          'Invalid or expired refresh token',
          AuthErrorCodes.REFRESH_TOKEN_INVALID,
          401,
        );
      }
      if (error instanceof JsonWebTokenError) {
        logWarn('Invalid refresh token format');
        throw new AuthError(
          'Invalid or expired refresh token',
          AuthErrorCodes.REFRESH_TOKEN_INVALID,
          401,
        );
      }
      throw error;
    }
  }

  decodeToken(token: string): DecodedToken | null {
    const decoded = jwt.decode(token);
    if (!decoded || typeof decoded === 'string') {
      return null;
    }
    return decoded as DecodedToken;
  }

  getRefreshTokenExpiry(): Date {
    const expiry = jwtConfig.refreshExpiry;
    const match = expiry.match(/^(\d+)([smhd])$/);
    if (!match) {
      return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    }

    const value = parseInt(match[1], 10);
    const unit = match[2];
    const multipliers: Record<string, number> = {
      s: 1000,
      m: 60 * 1000,
      h: 60 * 60 * 1000,
      d: 24 * 60 * 60 * 1000,
    };

    return new Date(Date.now() + value * multipliers[unit]);
  }
}

export const tokenService = new TokenService();
