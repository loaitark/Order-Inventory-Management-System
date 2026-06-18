"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.toOrderItemEntity = toOrderItemEntity;
exports.toOrderEntity = toOrderEntity;
function toOrderItemEntity(record) {
    return {
        id: record.id,
        orderId: record.orderId,
        productId: record.productId,
        quantity: record.quantity,
        priceAtPurchase: record.priceAtPurchase.toNumber(),
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
        product: record.product,
    };
}
function toOrderEntity(record) {
    return {
        id: record.id,
        userId: record.userId,
        status: record.status,
        totalAmount: record.totalAmount.toNumber(),
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
        items: (record.orderItems ?? []).map(toOrderItemEntity),
    };
}
