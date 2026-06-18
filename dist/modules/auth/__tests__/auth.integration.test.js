"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const supertest_1 = __importDefault(require("supertest"));
const uuid_1 = require("uuid");
const app_1 = require("../../../app");
const client_1 = require("../../../database/client");
const app = (0, app_1.createApp)();
const testUser = {
    email: `auth-test-${(0, uuid_1.v4)()}@example.com`,
    password: 'Password1!',
    confirmPassword: 'Password1!',
};
describe('Auth API Integration', () => {
    let accessToken;
    let refreshToken;
    let userId;
    afterAll(async () => {
        if (userId) {
            await client_1.prisma.refreshToken.deleteMany({ where: { userId } });
            await client_1.prisma.user.deleteMany({ where: { id: userId } });
        }
        await client_1.prisma.$disconnect();
    });
    describe('POST /api/auth/register', () => {
        it('creates a new user and returns tokens', async () => {
            const response = await (0, supertest_1.default)(app).post('/api/auth/register').send(testUser);
            expect(response.status).toBe(201);
            expect(response.body.success).toBe(true);
            expect(response.body.user.email).toBe(testUser.email);
            expect(response.body.user.id).toBeDefined();
            expect(response.body.accessToken).toBeDefined();
            expect(response.body.refreshToken).toBeDefined();
            expect(response.body.user.password).toBeUndefined();
            userId = response.body.user.id;
            accessToken = response.body.accessToken;
            refreshToken = response.body.refreshToken;
        });
        it('rejects duplicate email with 409', async () => {
            const response = await (0, supertest_1.default)(app).post('/api/auth/register').send(testUser);
            expect(response.status).toBe(409);
            expect(response.body.success).toBe(false);
            expect(response.body.error.code).toBe('AUTH_004');
        });
        it('rejects invalid input with 400', async () => {
            const response = await (0, supertest_1.default)(app).post('/api/auth/register').send({
                email: 'bad-email',
                password: 'weak',
                confirmPassword: 'weak',
            });
            expect(response.status).toBe(400);
            expect(response.body.success).toBe(false);
        });
    });
    describe('POST /api/auth/login', () => {
        it('authenticates valid credentials', async () => {
            const response = await (0, supertest_1.default)(app).post('/api/auth/login').send({
                email: testUser.email,
                password: testUser.password,
            });
            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.user.email).toBe(testUser.email);
            expect(response.body.accessToken).toBeDefined();
            expect(response.body.refreshToken).toBeDefined();
            accessToken = response.body.accessToken;
            refreshToken = response.body.refreshToken;
        });
        it('rejects invalid credentials with 401', async () => {
            const response = await (0, supertest_1.default)(app).post('/api/auth/login').send({
                email: testUser.email,
                password: 'WrongPass1!',
            });
            expect(response.status).toBe(401);
            expect(response.body.error.code).toBe('AUTH_001');
        });
    });
    describe('POST /api/auth/refresh', () => {
        it('returns a new access token', async () => {
            const response = await (0, supertest_1.default)(app).post('/api/auth/refresh').send({ refreshToken });
            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.accessToken).toBeDefined();
            accessToken = response.body.accessToken;
        });
        it('rejects invalid refresh token', async () => {
            const response = await (0, supertest_1.default)(app)
                .post('/api/auth/refresh')
                .send({ refreshToken: 'invalid.token.value' });
            expect(response.status).toBe(401);
            expect(response.body.error.code).toBe('AUTH_007');
        });
    });
    describe('GET /api/auth/me', () => {
        it('returns authenticated user profile', async () => {
            const response = await (0, supertest_1.default)(app)
                .get('/api/auth/me')
                .set('Authorization', `Bearer ${accessToken}`);
            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.user.email).toBe(testUser.email);
            expect(response.body.user.createdAt).toBeDefined();
        });
        it('returns 401 without token', async () => {
            const response = await (0, supertest_1.default)(app).get('/api/auth/me');
            expect(response.status).toBe(401);
            expect(response.body.error.code).toBe('AUTH_009');
        });
        it('returns 401 for invalid token format', async () => {
            const response = await (0, supertest_1.default)(app)
                .get('/api/auth/me')
                .set('Authorization', 'InvalidFormat token');
            expect(response.status).toBe(401);
            expect(response.body.error.code).toBe('AUTH_009');
        });
    });
    describe('POST /api/auth/logout', () => {
        it('logs out successfully', async () => {
            const response = await (0, supertest_1.default)(app).post('/api/auth/logout').send({ refreshToken });
            expect(response.status).toBe(200);
            expect(response.body.success).toBe(true);
            expect(response.body.message).toBe('Logged out successfully');
        });
        it('rejects revoked refresh token on refresh', async () => {
            const response = await (0, supertest_1.default)(app).post('/api/auth/refresh').send({ refreshToken });
            expect(response.status).toBe(401);
            expect(response.body.error.code).toBe('AUTH_007');
        });
    });
});
