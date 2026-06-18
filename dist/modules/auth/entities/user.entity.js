"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.toPublicUser = toPublicUser;
exports.toLoginUser = toLoginUser;
function toPublicUser(user) {
    return {
        id: user.id,
        email: user.email,
        createdAt: user.createdAt,
    };
}
function toLoginUser(user) {
    return {
        id: user.id,
        email: user.email,
    };
}
