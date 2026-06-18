import bcrypt from 'bcrypt';
import { bcryptConfig } from '@config/index';
import { logInfo, logWarn, logError } from '@utils/logger';
import { AuthError, AuthErrorCodes } from '@utils/errors';
import { RegisterDto, LoginDto, TokenPair } from '../dto/auth.dto';
import { UserEntity, toPublicUser, toLoginUser } from '../entities/user.entity';
import { userRepository, UserRepository } from '../repositories/user.repository';
import {
  refreshTokenRepository,
  RefreshTokenRepository,
} from '../repositories/refresh-token.repository';
import { tokenService, TokenService } from './token.service';

export interface AuthContext {
  ip?: string;
  userAgent?: string;
}

export class AuthService {
  constructor(
    private readonly users: UserRepository = userRepository,
    private readonly refreshTokens: RefreshTokenRepository = refreshTokenRepository,
    private readonly tokens: TokenService = tokenService,
  ) {}

  async register(
    userData: RegisterDto,
    context: AuthContext = {},
  ): Promise<{ user: UserEntity; tokens: TokenPair }> {
    logInfo('User registration attempt', {
      email: userData.email,
      ip: context.ip,
      userAgent: context.userAgent,
    });

    const emailExists = await this.users.exists(userData.email);
    if (emailExists) {
      logWarn('Registration failed: email already exists', {
        email: userData.email,
        ip: context.ip,
      });
      throw new AuthError('Email already exists', AuthErrorCodes.EMAIL_ALREADY_EXISTS, 409);
    }

    const hashedPassword = await bcrypt.hash(userData.password, bcryptConfig.saltRounds);
    const user = await this.users.create(userData.email, hashedPassword);
    const tokenPair = await this.issueTokens(user);

    logInfo('User registered successfully', { userId: user.id, ip: context.ip });
    return { user, tokens: tokenPair };
  }

  async login(
    credentials: LoginDto,
    context: AuthContext = {},
  ): Promise<{ user: UserEntity; tokens: TokenPair }> {
    const user = await this.validateUser(credentials.email, credentials.password);

    if (!user) {
      logWarn('Failed login attempt', {
        email: credentials.email,
        ip: context.ip,
        userAgent: context.userAgent,
      });
      throw new AuthError('Invalid credentials', AuthErrorCodes.INVALID_CREDENTIALS, 401);
    }

    const { password: _password, ...userWithoutPassword } = user;
    const tokenPair = await this.issueTokens(userWithoutPassword);

    logInfo('User logged in successfully', {
      userId: user.id,
      ip: context.ip,
      userAgent: context.userAgent,
    });

    return { user: userWithoutPassword, tokens: tokenPair };
  }

  async refreshToken(refreshToken: string): Promise<{ accessToken: string }> {
    logInfo('Token refresh attempt');

    const decoded = await this.tokens.verifyRefreshToken(refreshToken);
    const storedToken = await this.refreshTokens.findByToken(refreshToken);

    if (!storedToken || storedToken.revoked || storedToken.expiresAt < new Date()) {
      logWarn('Refresh token invalid or revoked', { userId: decoded.sub });
      throw new AuthError(
        'Invalid or expired refresh token',
        AuthErrorCodes.REFRESH_TOKEN_INVALID,
        401,
      );
    }

    const user = await this.users.findById(decoded.sub);
    if (!user) {
      throw new AuthError('User not found', AuthErrorCodes.USER_NOT_FOUND, 401);
    }

    const accessToken = this.tokens.generateAccessToken(user);
    logInfo('Token refreshed successfully', { userId: user.id });

    return { accessToken };
  }

  async logout(refreshToken?: string): Promise<void> {
    if (refreshToken) {
      await this.refreshTokens.revoke(refreshToken);
      const decoded = this.tokens.decodeToken(refreshToken);
      logInfo('User logged out', { userId: decoded?.sub });
    } else {
      logInfo('Logout request without refresh token');
    }
  }

  async validateUser(email: string, password: string): Promise<(UserEntity & { password: string }) | null> {
    const user = await this.users.findByEmail(email);
    if (!user) {
      return null;
    }

    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) {
      return null;
    }

    return user;
  }

  async getCurrentUser(userId: string): Promise<UserEntity | null> {
    return this.users.findById(userId);
  }

  formatRegisterResponse(user: UserEntity, tokens: TokenPair) {
    return {
      user: toPublicUser(user),
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    };
  }

  formatLoginResponse(user: UserEntity, tokens: TokenPair) {
    return {
      user: toLoginUser(user),
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    };
  }

  private async issueTokens(user: UserEntity): Promise<TokenPair> {
    const accessToken = this.tokens.generateAccessToken(user);
    const refreshToken = this.tokens.generateRefreshToken(user);
    const expiresAt = this.tokens.getRefreshTokenExpiry();

    try {
      await this.refreshTokens.create(user.id, refreshToken, expiresAt);
    } catch (error) {
      logError('Failed to store refresh token', error, { userId: user.id });
      throw error;
    }

    return { accessToken, refreshToken };
  }
}

export const authService = new AuthService();
