import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { validate } from '@middleware/validate.middleware';
import { authController } from './controllers/auth.controller';
import { authGuard } from './middleware/auth.middleware';
import {
  registerSchema,
  loginSchema,
  refreshSchema,
  logoutSchema,
} from './validations/auth.validation';

const authRouter = Router();

const loginRateLimiter = rateLimit({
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

const registerRateLimiter = rateLimit({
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

const refreshRateLimiter = rateLimit({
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

authRouter.post(
  '/api/auth/register',
  registerRateLimiter,
  validate(registerSchema),
  authController.register.bind(authController),
);

authRouter.post(
  '/api/auth/login',
  loginRateLimiter,
  validate(loginSchema),
  authController.login.bind(authController),
);

authRouter.post(
  '/api/auth/refresh',
  refreshRateLimiter,
  validate(refreshSchema),
  authController.refresh.bind(authController),
);

authRouter.post(
  '/api/auth/logout',
  validate(logoutSchema),
  authController.logout.bind(authController),
);

authRouter.get('/api/auth/me', authGuard, authController.me.bind(authController));

export default authRouter;
