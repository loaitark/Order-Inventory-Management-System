import jwt from 'jsonwebtoken';
import { TokenService } from '../services/token.service';
import { AuthErrorCodes } from '@utils/errors';
import { UserEntity } from '../entities/user.entity';

jest.mock('@config/index', () => ({
  jwtConfig: {
    accessSecret: 'test-access-secret-key-min16',
    refreshSecret: 'test-refresh-secret-key-min16',
    accessExpiry: '15m',
    refreshExpiry: '7d',
  },
}));

jest.mock('@utils/logger', () => ({
  logDebug: jest.fn(),
  logWarn: jest.fn(),
  logInfo: jest.fn(),
}));

describe('TokenService', () => {
  const tokenService = new TokenService();
  const user: UserEntity = {
    id: 'user-123',
    email: 'test@example.com',
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  describe('generateAccessToken', () => {
    it('generates valid JWT with user id and email', async () => {
      const token = tokenService.generateAccessToken(user);
      const decoded = jwt.decode(token) as { sub: string; email: string; exp: number };

      expect(decoded.sub).toBe(user.id);
      expect(decoded.email).toBe(user.email);
      expect(decoded.exp).toBeGreaterThan(Math.floor(Date.now() / 1000));
    });

    it('uses access secret for signing', async () => {
      const token = tokenService.generateAccessToken(user);

      await expect(tokenService.verifyAccessToken(token)).resolves.toMatchObject({
        sub: user.id,
        email: user.email,
      });
    });
  });

  describe('generateRefreshToken', () => {
    it('generates valid refresh token with longer expiry', async () => {
      const accessToken = tokenService.generateAccessToken(user);
      const refreshToken = tokenService.generateRefreshToken(user);

      const accessDecoded = jwt.decode(accessToken) as { exp: number };
      const refreshDecoded = jwt.decode(refreshToken) as { exp: number };

      expect(refreshDecoded.exp).toBeGreaterThan(accessDecoded.exp);
    });

    it('uses refresh secret (different from access)', () => {
      const refreshToken = tokenService.generateRefreshToken(user);

      expect(
        jwt.verify(refreshToken, 'test-refresh-secret-key-min16'),
      ).toMatchObject({ sub: user.id });

      expect(() => jwt.verify(refreshToken, 'test-access-secret-key-min16')).toThrow();
    });
  });

  describe('verifyAccessToken', () => {
    it('verifies and decodes valid token', async () => {
      const token = tokenService.generateAccessToken(user);
      const decoded = await tokenService.verifyAccessToken(token);

      expect(decoded.sub).toBe(user.id);
      expect(decoded.email).toBe(user.email);
    });

    it('throws AUTH_003 for malformed token', async () => {
      await expect(tokenService.verifyAccessToken('invalid.token.here')).rejects.toMatchObject({
        errorCode: AuthErrorCodes.INVALID_TOKEN_FORMAT,
        statusCode: 401,
      });
    });

    it('throws AUTH_003 for invalid signature', async () => {
      const token = jwt.sign(
        { sub: user.id, email: user.email },
        'wrong-secret-key-min16chars',
      );

      await expect(tokenService.verifyAccessToken(token)).rejects.toMatchObject({
        errorCode: AuthErrorCodes.INVALID_TOKEN_FORMAT,
        statusCode: 401,
      });
    });

    it('throws AUTH_002 for expired token', async () => {
      const expiredToken = jwt.sign(
        { sub: user.id, email: user.email },
        'test-access-secret-key-min16',
        { expiresIn: '-1s' },
      );

      await expect(tokenService.verifyAccessToken(expiredToken)).rejects.toMatchObject({
        errorCode: AuthErrorCodes.TOKEN_EXPIRED,
        statusCode: 403,
      });
    });
  });

  describe('verifyRefreshToken', () => {
    it('verifies valid refresh token', async () => {
      const token = tokenService.generateRefreshToken(user);
      const decoded = await tokenService.verifyRefreshToken(token);

      expect(decoded.sub).toBe(user.id);
    });

    it('throws AUTH_007 for expired refresh token', async () => {
      const expiredToken = jwt.sign(
        { sub: user.id, email: user.email },
        'test-refresh-secret-key-min16',
        { expiresIn: '-1s' },
      );

      await expect(tokenService.verifyRefreshToken(expiredToken)).rejects.toMatchObject({
        errorCode: AuthErrorCodes.REFRESH_TOKEN_INVALID,
        statusCode: 401,
      });
    });

    it('throws AUTH_007 for invalid refresh token', async () => {
      await expect(tokenService.verifyRefreshToken('not-a-jwt')).rejects.toMatchObject({
        errorCode: AuthErrorCodes.REFRESH_TOKEN_INVALID,
        statusCode: 401,
      });
    });
  });

  describe('decodeToken', () => {
    it('decodes token without verification', () => {
      const token = tokenService.generateAccessToken(user);
      const decoded = tokenService.decodeToken(token);
      expect(decoded?.sub).toBe(user.id);
    });

    it('returns null for invalid decode input', () => {
      expect(tokenService.decodeToken('not-a-jwt')).toBeNull();
    });
  });

  describe('getRefreshTokenExpiry', () => {
    it('computes refresh token expiry in the future', () => {
      const expiry = tokenService.getRefreshTokenExpiry();
      expect(expiry.getTime()).toBeGreaterThan(Date.now());
    });
  });
});
