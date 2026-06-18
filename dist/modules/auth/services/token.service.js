"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.tokenService = exports.TokenService = void 0;
const jsonwebtoken_1 = __importStar(require("jsonwebtoken"));
const uuid_1 = require("uuid");
const index_1 = require("../../../config/index");
const logger_1 = require("../../../utils/logger");
const errors_1 = require("../../../utils/errors");
class TokenService {
    generateAccessToken(user) {
        const token = jsonwebtoken_1.default.sign({ sub: user.id, email: user.email, jti: (0, uuid_1.v4)() }, index_1.jwtConfig.accessSecret, {
            expiresIn: index_1.jwtConfig.accessExpiry,
        });
        (0, logger_1.logDebug)('Access token generated', { userId: user.id });
        return token;
    }
    generateRefreshToken(user) {
        const token = jsonwebtoken_1.default.sign({ sub: user.id, email: user.email, jti: (0, uuid_1.v4)() }, index_1.jwtConfig.refreshSecret, {
            expiresIn: index_1.jwtConfig.refreshExpiry,
        });
        (0, logger_1.logDebug)('Refresh token generated', { userId: user.id });
        return token;
    }
    async verifyAccessToken(token) {
        try {
            const decoded = jsonwebtoken_1.default.verify(token, index_1.jwtConfig.accessSecret);
            return decoded;
        }
        catch (error) {
            if (error instanceof jsonwebtoken_1.TokenExpiredError) {
                (0, logger_1.logWarn)('Access token expired');
                throw new errors_1.AuthError('Token expired', errors_1.AuthErrorCodes.TOKEN_EXPIRED, 403);
            }
            if (error instanceof jsonwebtoken_1.JsonWebTokenError) {
                (0, logger_1.logWarn)('Invalid access token format');
                throw new errors_1.AuthError('Invalid token format', errors_1.AuthErrorCodes.INVALID_TOKEN_FORMAT, 401);
            }
            throw error;
        }
    }
    async verifyRefreshToken(token) {
        try {
            const decoded = jsonwebtoken_1.default.verify(token, index_1.jwtConfig.refreshSecret);
            return decoded;
        }
        catch (error) {
            if (error instanceof jsonwebtoken_1.TokenExpiredError) {
                (0, logger_1.logWarn)('Refresh token expired');
                throw new errors_1.AuthError('Invalid or expired refresh token', errors_1.AuthErrorCodes.REFRESH_TOKEN_INVALID, 401);
            }
            if (error instanceof jsonwebtoken_1.JsonWebTokenError) {
                (0, logger_1.logWarn)('Invalid refresh token format');
                throw new errors_1.AuthError('Invalid or expired refresh token', errors_1.AuthErrorCodes.REFRESH_TOKEN_INVALID, 401);
            }
            throw error;
        }
    }
    decodeToken(token) {
        const decoded = jsonwebtoken_1.default.decode(token);
        if (!decoded || typeof decoded === 'string') {
            return null;
        }
        return decoded;
    }
    getRefreshTokenExpiry() {
        const expiry = index_1.jwtConfig.refreshExpiry;
        const match = expiry.match(/^(\d+)([smhd])$/);
        if (!match) {
            return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
        }
        const value = parseInt(match[1], 10);
        const unit = match[2];
        const multipliers = {
            s: 1000,
            m: 60 * 1000,
            h: 60 * 60 * 1000,
            d: 24 * 60 * 60 * 1000,
        };
        return new Date(Date.now() + value * multipliers[unit]);
    }
}
exports.TokenService = TokenService;
exports.tokenService = new TokenService();
