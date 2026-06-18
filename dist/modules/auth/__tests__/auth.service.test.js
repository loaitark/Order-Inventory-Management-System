"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const bcrypt_1 = __importDefault(require("bcrypt"));
const auth_service_1 = require("../services/auth.service");
const errors_1 = require("../../../utils/errors");
jest.mock('@database/client', () => ({
    prisma: {},
}));
jest.mock('@config/index', () => ({
    bcryptConfig: { saltRounds: 4 },
    jwtConfig: {
        accessSecret: 'test-access-secret-key-min16',
        refreshSecret: 'test-refresh-secret-key-min16',
        accessExpiry: '15m',
        refreshExpiry: '7d',
    },
}));
jest.mock('@utils/logger', () => ({
    logInfo: jest.fn(),
    logWarn: jest.fn(),
    logError: jest.fn(),
}));
describe('AuthService', () => {
    const mockUser = {
        id: 'user-1',
        email: 'test@example.com',
        createdAt: new Date(),
        updatedAt: new Date(),
    };
    const mockUserWithPassword = {
        ...mockUser,
        password: '$2b$04$hashedpasswordvalue',
    };
    let users;
    let refreshTokens;
    let tokens;
    let authService;
    beforeEach(() => {
        users = {
            create: jest.fn(),
            findByEmail: jest.fn(),
            findById: jest.fn(),
            exists: jest.fn(),
            update: jest.fn(),
        };
        refreshTokens = {
            create: jest.fn(),
            findByToken: jest.fn(),
            revoke: jest.fn(),
            revokeAllUserTokens: jest.fn(),
            deleteExpiredTokens: jest.fn(),
        };
        tokens = {
            generateAccessToken: jest.fn().mockReturnValue('access-token'),
            generateRefreshToken: jest.fn().mockReturnValue('refresh-token'),
            verifyAccessToken: jest.fn(),
            verifyRefreshToken: jest.fn(),
            decodeToken: jest.fn(),
            getRefreshTokenExpiry: jest.fn().mockReturnValue(new Date(Date.now() + 86400000)),
        };
        authService = new auth_service_1.AuthService(users, refreshTokens, tokens);
    });
    describe('register', () => {
        it('registers a new user and returns tokens', async () => {
            users.exists.mockResolvedValue(false);
            users.create.mockResolvedValue(mockUser);
            refreshTokens.create.mockResolvedValue({});
            const result = await authService.register({
                email: 'test@example.com',
                password: 'Password1!',
                confirmPassword: 'Password1!',
            });
            expect(result.user).toEqual(mockUser);
            expect(result.tokens.accessToken).toBe('access-token');
            expect(result.tokens.refreshToken).toBe('refresh-token');
            expect(refreshTokens.create).toHaveBeenCalled();
        });
        it('hashes password before saving', async () => {
            users.exists.mockResolvedValue(false);
            users.create.mockImplementation(async (_email, hashedPassword) => {
                expect(hashedPassword).not.toBe('Password1!');
                expect(await bcrypt_1.default.compare('Password1!', hashedPassword)).toBe(true);
                return mockUser;
            });
            refreshTokens.create.mockResolvedValue({});
            await authService.register({
                email: 'test@example.com',
                password: 'Password1!',
                confirmPassword: 'Password1!',
            });
            expect(users.create).toHaveBeenCalled();
        });
        it('returns user without password', async () => {
            users.exists.mockResolvedValue(false);
            users.create.mockResolvedValue(mockUser);
            refreshTokens.create.mockResolvedValue({});
            const result = await authService.register({
                email: 'test@example.com',
                password: 'Password1!',
                confirmPassword: 'Password1!',
            });
            expect(result.user).not.toHaveProperty('password');
        });
        it('throws AUTH_004 when email already exists', async () => {
            users.exists.mockResolvedValue(true);
            await expect(authService.register({
                email: 'test@example.com',
                password: 'Password1!',
                confirmPassword: 'Password1!',
            })).rejects.toMatchObject({ errorCode: errors_1.AuthErrorCodes.EMAIL_ALREADY_EXISTS, statusCode: 409 });
        });
    });
    describe('login', () => {
        it('logs in with valid credentials and returns tokens', async () => {
            const hash = await bcrypt_1.default.hash('Password1!', 4);
            users.findByEmail.mockResolvedValue({ ...mockUser, password: hash });
            const result = await authService.login({
                email: 'test@example.com',
                password: 'Password1!',
            });
            expect(result.user).toEqual(mockUser);
            expect(result.user).not.toHaveProperty('password');
            expect(result.tokens.accessToken).toBe('access-token');
            expect(result.tokens.refreshToken).toBe('refresh-token');
        });
        it('throws AUTH_001 when user not found', async () => {
            users.findByEmail.mockResolvedValue(null);
            await expect(authService.login({ email: 'test@example.com', password: 'wrong' })).rejects.toMatchObject({ errorCode: errors_1.AuthErrorCodes.INVALID_CREDENTIALS, statusCode: 401 });
        });
        it('throws AUTH_001 when password is incorrect', async () => {
            const hash = await bcrypt_1.default.hash('Password1!', 4);
            users.findByEmail.mockResolvedValue({ ...mockUser, password: hash });
            await expect(authService.login({ email: 'test@example.com', password: 'WrongPass1!' })).rejects.toMatchObject({ errorCode: errors_1.AuthErrorCodes.INVALID_CREDENTIALS, statusCode: 401 });
        });
    });
    describe('refreshToken', () => {
        it('returns new access token for valid refresh token', async () => {
            tokens.verifyRefreshToken.mockResolvedValue({ sub: 'user-1', email: 'test@example.com' });
            refreshTokens.findByToken.mockResolvedValue({
                id: 'rt-1',
                token: 'refresh-token',
                userId: 'user-1',
                expiresAt: new Date(Date.now() + 86400000),
                revoked: false,
                createdAt: new Date(),
            });
            users.findById.mockResolvedValue(mockUser);
            const result = await authService.refreshToken('refresh-token');
            expect(result.accessToken).toBe('access-token');
        });
        it('throws AUTH_007 for revoked refresh token', async () => {
            tokens.verifyRefreshToken.mockResolvedValue({ sub: 'user-1', email: 'test@example.com' });
            refreshTokens.findByToken.mockResolvedValue({
                id: 'rt-1',
                token: 'refresh-token',
                userId: 'user-1',
                expiresAt: new Date(Date.now() + 86400000),
                revoked: true,
                createdAt: new Date(),
            });
            await expect(authService.refreshToken('refresh-token')).rejects.toMatchObject({
                errorCode: errors_1.AuthErrorCodes.REFRESH_TOKEN_INVALID,
                statusCode: 401,
            });
        });
        it('throws AUTH_007 for expired stored refresh token', async () => {
            tokens.verifyRefreshToken.mockResolvedValue({ sub: 'user-1', email: 'test@example.com' });
            refreshTokens.findByToken.mockResolvedValue({
                id: 'rt-1',
                token: 'refresh-token',
                userId: 'user-1',
                expiresAt: new Date(Date.now() - 1000),
                revoked: false,
                createdAt: new Date(),
            });
            await expect(authService.refreshToken('refresh-token')).rejects.toMatchObject({
                errorCode: errors_1.AuthErrorCodes.REFRESH_TOKEN_INVALID,
                statusCode: 401,
            });
        });
        it('throws AUTH_005 when user not found', async () => {
            tokens.verifyRefreshToken.mockResolvedValue({ sub: 'user-1', email: 'test@example.com' });
            refreshTokens.findByToken.mockResolvedValue({
                id: 'rt-1',
                token: 'refresh-token',
                userId: 'user-1',
                expiresAt: new Date(Date.now() + 86400000),
                revoked: false,
                createdAt: new Date(),
            });
            users.findById.mockResolvedValue(null);
            await expect(authService.refreshToken('refresh-token')).rejects.toMatchObject({
                errorCode: errors_1.AuthErrorCodes.USER_NOT_FOUND,
                statusCode: 401,
            });
        });
    });
    describe('logout', () => {
        it('revokes refresh token when provided', async () => {
            tokens.decodeToken.mockReturnValue({ sub: 'user-1', email: 'test@example.com' });
            await authService.logout('refresh-token');
            expect(refreshTokens.revoke).toHaveBeenCalledWith('refresh-token');
        });
        it('completes without token', async () => {
            await expect(authService.logout()).resolves.toBeUndefined();
            expect(refreshTokens.revoke).not.toHaveBeenCalled();
        });
    });
    describe('getCurrentUser', () => {
        it('returns user by id', async () => {
            users.findById.mockResolvedValue(mockUser);
            const user = await authService.getCurrentUser('user-1');
            expect(user).toEqual(mockUser);
        });
    });
    describe('validateUser', () => {
        it('returns user with password when credentials are valid', async () => {
            const hash = await bcrypt_1.default.hash('Password1!', 4);
            users.findByEmail.mockResolvedValue({ ...mockUser, password: hash });
            const result = await authService.validateUser('test@example.com', 'Password1!');
            expect(result?.email).toBe('test@example.com');
            expect(result?.password).toBe(hash);
        });
        it('returns null for invalid password', async () => {
            users.findByEmail.mockResolvedValue(mockUserWithPassword);
            const result = await authService.validateUser('test@example.com', 'wrong');
            expect(result).toBeNull();
        });
    });
});
