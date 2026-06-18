"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.authController = exports.AuthController = void 0;
const auth_service_1 = require("../services/auth.service");
const auth_middleware_1 = require("../middleware/auth.middleware");
const errors_1 = require("../../../utils/errors");
class AuthController {
    async register(req, res, next) {
        try {
            const body = req.body;
            const { user, tokens } = await auth_service_1.authService.register(body, (0, auth_middleware_1.getAuthContext)(req));
            res.status(201).json({
                success: true,
                ...auth_service_1.authService.formatRegisterResponse(user, tokens),
            });
        }
        catch (error) {
            next(error);
        }
    }
    async login(req, res, next) {
        try {
            const body = req.body;
            const { user, tokens } = await auth_service_1.authService.login(body, (0, auth_middleware_1.getAuthContext)(req));
            res.status(200).json({
                success: true,
                ...auth_service_1.authService.formatLoginResponse(user, tokens),
            });
        }
        catch (error) {
            next(error);
        }
    }
    async refresh(req, res, next) {
        try {
            const { refreshToken } = req.body;
            const result = await auth_service_1.authService.refreshToken(refreshToken);
            res.status(200).json({
                success: true,
                ...result,
            });
        }
        catch (error) {
            next(error);
        }
    }
    async logout(req, res, next) {
        try {
            const { refreshToken } = req.body;
            await auth_service_1.authService.logout(refreshToken);
            res.status(200).json({
                success: true,
                message: 'Logged out successfully',
            });
        }
        catch (error) {
            next(error);
        }
    }
    async me(req, res, next) {
        try {
            if (!req.user) {
                throw new errors_1.AuthError('Unauthorized access', errors_1.AuthErrorCodes.UNAUTHORIZED_ACCESS, 401);
            }
            const user = await auth_service_1.authService.getCurrentUser(req.user.id);
            if (!user) {
                throw new errors_1.AuthError('User not found', errors_1.AuthErrorCodes.USER_NOT_FOUND, 401);
            }
            res.status(200).json({
                success: true,
                user: {
                    id: user.id,
                    email: user.email,
                    createdAt: user.createdAt,
                },
            });
        }
        catch (error) {
            next(error);
        }
    }
}
exports.AuthController = AuthController;
exports.authController = new AuthController();
