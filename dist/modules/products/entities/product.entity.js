"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.toProductEntity = toProductEntity;
function toProductEntity(record) {
    return {
        id: record.id,
        sku: record.sku,
        name: record.name,
        price: record.price.toNumber(),
        stockQuantity: record.stockQuantity,
        isDeleted: record.isDeleted,
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
    };
}
