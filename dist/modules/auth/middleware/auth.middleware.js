"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.authGuard = authGuard;
exports.optionalAuth = optionalAuth;
exports.getAuthContext = getAuthContext;
const errors_1 = require("../../../utils/errors");
const logger_1 = require("../../../utils/logger");
const token_service_1 = require("../services/token.service");
const auth_service_1 = require("../services/auth.service");
function extractBearerToken(authHeader) {
    if (!authHeader) {
        return null;
    }
    const parts = authHeader.split(' ');
    if (parts.length !== 2 || parts[0] !== 'Bearer' || !parts[1]) {
        return null;
    }
    return parts[1];
}
async function authGuard(req, res, next) {
    try {
        const token = extractBearerToken(req.headers.authorization);
        if (!token) {
            (0, logger_1.logWarn)('Missing authorization header', {
                ip: req.ip,
                userAgent: req.headers['user-agent'],
                correlationId: req.correlationId,
            });
            throw new errors_1.AuthError('Missing authorization header', errors_1.AuthErrorCodes.MISSING_AUTHORIZATION, 401);
        }
        const decoded = await token_service_1.tokenService.verifyAccessToken(token);
        const user = await auth_service_1.authService.getCurrentUser(decoded.sub);
        if (!user) {
            throw new errors_1.AuthError('User not found', errors_1.AuthErrorCodes.USER_NOT_FOUND, 401);
        }
        req.user = { id: user.id, email: user.email };
        next();
    }
    catch (error) {
        next(error);
    }
}
async function optionalAuth(req, _res, next) {
    try {
        const token = extractBearerToken(req.headers.authorization);
        if (!token) {
            next();
            return;
        }
        const decoded = await token_service_1.tokenService.verifyAccessToken(token);
        const user = await auth_service_1.authService.getCurrentUser(decoded.sub);
        if (user) {
            req.user = { id: user.id, email: user.email };
        }
        next();
    }
    catch {
        next();
    }
}
function getAuthContext(req) {
    return {
        ip: req.ip,
        userAgent: req.headers['user-agent'],
    };
}
