"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const token_service_1 = require("../services/token.service");
const errors_1 = require("../../../utils/errors");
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
    const tokenService = new token_service_1.TokenService();
    const user = {
        id: 'user-123',
        email: 'test@example.com',
        createdAt: new Date(),
        updatedAt: new Date(),
    };
    describe('generateAccessToken', () => {
        it('generates valid JWT with user id and email', async () => {
            const token = tokenService.generateAccessToken(user);
            const decoded = jsonwebtoken_1.default.decode(token);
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
            const accessDecoded = jsonwebtoken_1.default.decode(accessToken);
            const refreshDecoded = jsonwebtoken_1.default.decode(refreshToken);
            expect(refreshDecoded.exp).toBeGreaterThan(accessDecoded.exp);
        });
        it('uses refresh secret (different from access)', () => {
            const refreshToken = tokenService.generateRefreshToken(user);
            expect(jsonwebtoken_1.default.verify(refreshToken, 'test-refresh-secret-key-min16')).toMatchObject({ sub: user.id });
            expect(() => jsonwebtoken_1.default.verify(refreshToken, 'test-access-secret-key-min16')).toThrow();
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
                errorCode: errors_1.AuthErrorCodes.INVALID_TOKEN_FORMAT,
                statusCode: 401,
            });
        });
        it('throws AUTH_003 for invalid signature', async () => {
            const token = jsonwebtoken_1.default.sign({ sub: user.id, email: user.email }, 'wrong-secret-key-min16chars');
            await expect(tokenService.verifyAccessToken(token)).rejects.toMatchObject({
                errorCode: errors_1.AuthErrorCodes.INVALID_TOKEN_FORMAT,
                statusCode: 401,
            });
        });
        it('throws AUTH_002 for expired token', async () => {
            const expiredToken = jsonwebtoken_1.default.sign({ sub: user.id, email: user.email }, 'test-access-secret-key-min16', { expiresIn: '-1s' });
            await expect(tokenService.verifyAccessToken(expiredToken)).rejects.toMatchObject({
                errorCode: errors_1.AuthErrorCodes.TOKEN_EXPIRED,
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
            const expiredToken = jsonwebtoken_1.default.sign({ sub: user.id, email: user.email }, 'test-refresh-secret-key-min16', { expiresIn: '-1s' });
            await expect(tokenService.verifyRefreshToken(expiredToken)).rejects.toMatchObject({
                errorCode: errors_1.AuthErrorCodes.REFRESH_TOKEN_INVALID,
                statusCode: 401,
            });
        });
        it('throws AUTH_007 for invalid refresh token', async () => {
            await expect(tokenService.verifyRefreshToken('not-a-jwt')).rejects.toMatchObject({
                errorCode: errors_1.AuthErrorCodes.REFRESH_TOKEN_INVALID,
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
