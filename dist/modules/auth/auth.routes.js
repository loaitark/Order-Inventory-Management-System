"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const validate_middleware_1 = require("../../middleware/validate.middleware");
const auth_controller_1 = require("./controllers/auth.controller");
const auth_middleware_1 = require("./middleware/auth.middleware");
const auth_validation_1 = require("./validations/auth.validation");
const authRouter = (0, express_1.Router)();
const loginRateLimiter = (0, express_rate_limit_1.default)({
    windowMs: 60 * 1000,
    max: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        message: 'Too many login attempts, please try again later',
        error: { code: 'RATE_LIMIT_EXCEEDED', details: {} },
    },
});
const registerRateLimiter = (0, express_rate_limit_1.default)({
    windowMs: 60 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        message: 'Too many registration attempts, please try again later',
        error: { code: 'RATE_LIMIT_EXCEEDED', details: {} },
    },
});
const refreshRateLimiter = (0, express_rate_limit_1.default)({
    windowMs: 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        message: 'Too many refresh requests, please try again later',
        error: { code: 'RATE_LIMIT_EXCEEDED', details: {} },
    },
});
authRouter.post('/api/auth/register', registerRateLimiter, (0, validate_middleware_1.validate)(auth_validation_1.registerSchema), auth_controller_1.authController.register.bind(auth_controller_1.authController));
authRouter.post('/api/auth/login', loginRateLimiter, (0, validate_middleware_1.validate)(auth_validation_1.loginSchema), auth_controller_1.authController.login.bind(auth_controller_1.authController));
authRouter.post('/api/auth/refresh', refreshRateLimiter, (0, validate_middleware_1.validate)(auth_validation_1.refreshSchema), auth_controller_1.authController.refresh.bind(auth_controller_1.authController));
authRouter.post('/api/auth/logout', (0, validate_middleware_1.validate)(auth_validation_1.logoutSchema), auth_controller_1.authController.logout.bind(auth_controller_1.authController));
authRouter.get('/api/auth/me', auth_middleware_1.authGuard, auth_controller_1.authController.me.bind(auth_controller_1.authController));
exports.default = authRouter;
