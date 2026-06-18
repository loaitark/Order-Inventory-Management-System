"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const auth_validation_1 = require("../../auth/validations/auth.validation");
describe('Auth Validation Schemas', () => {
    describe('registerSchema', () => {
        const validInput = {
            email: 'user@example.com',
            password: 'Password1!',
            confirmPassword: 'Password1!',
        };
        it('accepts valid registration input', () => {
            const result = auth_validation_1.registerSchema.safeParse(validInput);
            expect(result.success).toBe(true);
        });
        it('rejects invalid email', () => {
            const result = auth_validation_1.registerSchema.safeParse({ ...validInput, email: 'not-an-email' });
            expect(result.success).toBe(false);
        });
        it('rejects email over 255 characters', () => {
            const result = auth_validation_1.registerSchema.safeParse({
                ...validInput,
                email: `${'a'.repeat(250)}@example.com`,
            });
            expect(result.success).toBe(false);
        });
        it('rejects password without uppercase', () => {
            const result = auth_validation_1.registerSchema.safeParse({
                ...validInput,
                password: 'password1!',
                confirmPassword: 'password1!',
            });
            expect(result.success).toBe(false);
        });
        it('rejects password without lowercase', () => {
            const result = auth_validation_1.registerSchema.safeParse({
                ...validInput,
                password: 'PASSWORD1!',
                confirmPassword: 'PASSWORD1!',
            });
            expect(result.success).toBe(false);
        });
        it('rejects password without number', () => {
            const result = auth_validation_1.registerSchema.safeParse({
                ...validInput,
                password: 'Password!!',
                confirmPassword: 'Password!!',
            });
            expect(result.success).toBe(false);
        });
        it('rejects password without special character', () => {
            const result = auth_validation_1.registerSchema.safeParse({
                ...validInput,
                password: 'Password12',
                confirmPassword: 'Password12',
            });
            expect(result.success).toBe(false);
        });
        it('rejects password shorter than 8 characters', () => {
            const result = auth_validation_1.registerSchema.safeParse({
                ...validInput,
                password: 'Pass1!',
                confirmPassword: 'Pass1!',
            });
            expect(result.success).toBe(false);
        });
        it('rejects mismatched confirmPassword', () => {
            const result = auth_validation_1.registerSchema.safeParse({
                ...validInput,
                confirmPassword: 'Different1!',
            });
            expect(result.success).toBe(false);
        });
    });
    describe('loginSchema', () => {
        it('accepts valid login input', () => {
            const result = auth_validation_1.loginSchema.safeParse({
                email: 'user@example.com',
                password: 'anypassword',
            });
            expect(result.success).toBe(true);
        });
        it('rejects empty password', () => {
            const result = auth_validation_1.loginSchema.safeParse({
                email: 'user@example.com',
                password: '',
            });
            expect(result.success).toBe(false);
        });
    });
    describe('refreshSchema', () => {
        it('accepts valid refresh token input', () => {
            const result = auth_validation_1.refreshSchema.safeParse({ refreshToken: 'some-token' });
            expect(result.success).toBe(true);
        });
        it('rejects empty refresh token', () => {
            const result = auth_validation_1.refreshSchema.safeParse({ refreshToken: '' });
            expect(result.success).toBe(false);
        });
    });
    describe('logoutSchema', () => {
        it('accepts optional refresh token', () => {
            expect(auth_validation_1.logoutSchema.safeParse({}).success).toBe(true);
            expect(auth_validation_1.logoutSchema.safeParse({ refreshToken: 'token' }).success).toBe(true);
        });
    });
});
