import { Request, Response, NextFunction } from 'express';
import { authService } from '../services/auth.service';
import { getAuthContext } from '../middleware/auth.middleware';
import { RegisterInput, LoginInput, RefreshInput, LogoutInput } from '../validations/auth.validation';
import { AuthError, AuthErrorCodes } from '@utils/errors';

export class AuthController {
  async register(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = req.body as RegisterInput;
      const { user, tokens } = await authService.register(body, getAuthContext(req));
      res.status(201).json({
        success: true,
        ...authService.formatRegisterResponse(user, tokens),
      });
    } catch (error) {
      next(error);
    }
  }

  async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = req.body as LoginInput;
      const { user, tokens } = await authService.login(body, getAuthContext(req));
      res.status(200).json({
        success: true,
        ...authService.formatLoginResponse(user, tokens),
      });
    } catch (error) {
      next(error);
    }
  }

  async refresh(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { refreshToken } = req.body as RefreshInput;
      const result = await authService.refreshToken(refreshToken);
      res.status(200).json({
        success: true,
        ...result,
      });
    } catch (error) {
      next(error);
    }
  }

  async logout(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { refreshToken } = req.body as LogoutInput;
      await authService.logout(refreshToken);
      res.status(200).json({
        success: true,
        message: 'Logged out successfully',
      });
    } catch (error) {
      next(error);
    }
  }

  async me(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) {
        throw new AuthError('Unauthorized access', AuthErrorCodes.UNAUTHORIZED_ACCESS, 401);
      }

      const user = await authService.getCurrentUser(req.user.id);
      if (!user) {
        throw new AuthError('User not found', AuthErrorCodes.USER_NOT_FOUND, 401);
      }

      res.status(200).json({
        success: true,
        user: {
          id: user.id,
          email: user.email,
          createdAt: user.createdAt,
        },
      });
    } catch (error) {
      next(error);
    }
  }
}

export const authController = new AuthController();
