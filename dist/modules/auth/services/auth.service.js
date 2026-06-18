"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authService = exports.AuthService = void 0;
const bcrypt_1 = __importDefault(require("bcrypt"));
const index_1 = require("../../../config/index");
const logger_1 = require("../../../utils/logger");
const errors_1 = require("../../../utils/errors");
const user_entity_1 = require("../entities/user.entity");
const user_repository_1 = require("../repositories/user.repository");
const refresh_token_repository_1 = require("../repositories/refresh-token.repository");
const token_service_1 = require("./token.service");
class AuthService {
    constructor(users = user_repository_1.userRepository, refreshTokens = refresh_token_repository_1.refreshTokenRepository, tokens = token_service_1.tokenService) {
        this.users = users;
        this.refreshTokens = refreshTokens;
        this.tokens = tokens;
    }
    async register(userData, context = {}) {
        (0, logger_1.logInfo)('User registration attempt', {
            email: userData.email,
            ip: context.ip,
            userAgent: context.userAgent,
        });
        const emailExists = await this.users.exists(userData.email);
        if (emailExists) {
            (0, logger_1.logWarn)('Registration failed: email already exists', {
                email: userData.email,
                ip: context.ip,
            });
            throw new errors_1.AuthError('Email already exists', errors_1.AuthErrorCodes.EMAIL_ALREADY_EXISTS, 409);
        }
        const hashedPassword = await bcrypt_1.default.hash(userData.password, index_1.bcryptConfig.saltRounds);
        const user = await this.users.create(userData.email, hashedPassword);
        const tokenPair = await this.issueTokens(user);
        (0, logger_1.logInfo)('User registered successfully', { userId: user.id, ip: context.ip });
        return { user, tokens: tokenPair };
    }
    async login(credentials, context = {}) {
        const user = await this.validateUser(credentials.email, credentials.password);
        if (!user) {
            (0, logger_1.logWarn)('Failed login attempt', {
                email: credentials.email,
                ip: context.ip,
                userAgent: context.userAgent,
            });
            throw new errors_1.AuthError('Invalid credentials', errors_1.AuthErrorCodes.INVALID_CREDENTIALS, 401);
        }
        const { password: _password, ...userWithoutPassword } = user;
        const tokenPair = await this.issueTokens(userWithoutPassword);
        (0, logger_1.logInfo)('User logged in successfully', {
            userId: user.id,
            ip: context.ip,
            userAgent: context.userAgent,
        });
        return { user: userWithoutPassword, tokens: tokenPair };
    }
    async refreshToken(refreshToken) {
        (0, logger_1.logInfo)('Token refresh attempt');
        const decoded = await this.tokens.verifyRefreshToken(refreshToken);
        const storedToken = await this.refreshTokens.findByToken(refreshToken);
        if (!storedToken || storedToken.revoked || storedToken.expiresAt < new Date()) {
            (0, logger_1.logWarn)('Refresh token invalid or revoked', { userId: decoded.sub });
            throw new errors_1.AuthError('Invalid or expired refresh token', errors_1.AuthErrorCodes.REFRESH_TOKEN_INVALID, 401);
        }
        const user = await this.users.findById(decoded.sub);
        if (!user) {
            throw new errors_1.AuthError('User not found', errors_1.AuthErrorCodes.USER_NOT_FOUND, 401);
        }
        const accessToken = this.tokens.generateAccessToken(user);
        (0, logger_1.logInfo)('Token refreshed successfully', { userId: user.id });
        return { accessToken };
    }
    async logout(refreshToken) {
        if (refreshToken) {
            await this.refreshTokens.revoke(refreshToken);
            const decoded = this.tokens.decodeToken(refreshToken);
            (0, logger_1.logInfo)('User logged out', { userId: decoded?.sub });
        }
        else {
            (0, logger_1.logInfo)('Logout request without refresh token');
        }
    }
    async validateUser(email, password) {
        const user = await this.users.findByEmail(email);
        if (!user) {
            return null;
        }
        const isValid = await bcrypt_1.default.compare(password, user.password);
        if (!isValid) {
            return null;
        }
        return user;
    }
    async getCurrentUser(userId) {
        return this.users.findById(userId);
    }
    formatRegisterResponse(user, tokens) {
        return {
            user: (0, user_entity_1.toPublicUser)(user),
            accessToken: tokens.accessToken,
            refreshToken: tokens.refreshToken,
        };
    }
    formatLoginResponse(user, tokens) {
        return {
            user: (0, user_entity_1.toLoginUser)(user),
            accessToken: tokens.accessToken,
            refreshToken: tokens.refreshToken,
        };
    }
    async issueTokens(user) {
        const accessToken = this.tokens.generateAccessToken(user);
        const refreshToken = this.tokens.generateRefreshToken(user);
        const expiresAt = this.tokens.getRefreshTokenExpiry();
        try {
            await this.refreshTokens.create(user.id, refreshToken, expiresAt);
        }
        catch (error) {
            (0, logger_1.logError)('Failed to store refresh token', error, { userId: user.id });
            throw error;
        }
        return { accessToken, refreshToken };
    }
}
exports.AuthService = AuthService;
exports.authService = new AuthService();
