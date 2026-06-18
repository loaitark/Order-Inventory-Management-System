"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.refreshTokenRepository = exports.RefreshTokenRepository = void 0;
const client_1 = require("../../../database/client");
class RefreshTokenRepository {
    async create(userId, token, expiresAt) {
        return client_1.prisma.refreshToken.create({
            data: { userId, token, expiresAt },
        });
    }
    async findByToken(token) {
        return client_1.prisma.refreshToken.findUnique({ where: { token } });
    }
    async revoke(token) {
        await client_1.prisma.refreshToken.updateMany({
            where: { token },
            data: { revoked: true },
        });
    }
    async revokeAllUserTokens(userId) {
        await client_1.prisma.refreshToken.updateMany({
            where: { userId, revoked: false },
            data: { revoked: true },
        });
    }
    async deleteExpiredTokens() {
        await client_1.prisma.refreshToken.deleteMany({
            where: { expiresAt: { lt: new Date() } },
        });
    }
}
exports.RefreshTokenRepository = RefreshTokenRepository;
exports.refreshTokenRepository = new RefreshTokenRepository();
