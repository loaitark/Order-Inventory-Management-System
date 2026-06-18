"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.userRepository = exports.UserRepository = void 0;
const client_1 = require("../../../database/client");
function mapUser(record) {
    return {
        id: record.id,
        email: record.email,
        password: record.password,
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
    };
}
function mapUserWithoutPassword(record) {
    return {
        id: record.id,
        email: record.email,
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
    };
}
class UserRepository {
    async create(email, hashedPassword) {
        const user = await client_1.prisma.user.create({
            data: { email, password: hashedPassword },
            select: { id: true, email: true, createdAt: true, updatedAt: true },
        });
        return mapUserWithoutPassword(user);
    }
    async findByEmail(email) {
        const user = await client_1.prisma.user.findUnique({ where: { email } });
        return user ? mapUser(user) : null;
    }
    async findById(id) {
        const user = await client_1.prisma.user.findUnique({
            where: { id },
            select: { id: true, email: true, createdAt: true, updatedAt: true },
        });
        return user ? mapUserWithoutPassword(user) : null;
    }
    async exists(email) {
        const count = await client_1.prisma.user.count({ where: { email } });
        return count > 0;
    }
    async update(id, data) {
        const user = await client_1.prisma.user.update({
            where: { id },
            data,
            select: { id: true, email: true, createdAt: true, updatedAt: true },
        });
        return mapUserWithoutPassword(user);
    }
}
exports.UserRepository = UserRepository;
exports.userRepository = new UserRepository();
