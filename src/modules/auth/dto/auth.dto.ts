import { PublicUser } from '../entities/user.entity';

export interface RegisterDto {
  email: string;
  password: string;
  confirmPassword: string;
}

export interface LoginDto {
  email: string;
  password: string;
}

export interface RefreshTokenDto {
  refreshToken: string;
}

export interface LogoutDto {
  refreshToken?: string;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResponse {
  user: PublicUser;
  accessToken: string;
  refreshToken: string;
}

export interface RefreshResponse {
  accessToken: string;
}

export interface LogoutResponse {
  success: true;
  message: string;
}

export interface MeResponse {
  user: PublicUser;
}

export interface DecodedToken {
  sub: string;
  email: string;
  iat?: number;
  exp?: number;
}
