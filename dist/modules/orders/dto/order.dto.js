"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.toOrderItemResponse = toOrderItemResponse;
exports.toOrderResponse = toOrderResponse;
exports.toOrderListItemResponse = toOrderListItemResponse;
function toOrderItemResponse(item) {
    return {
        productId: item.productId,
        quantity: item.quantity,
        priceAtPurchase: item.priceAtPurchase,
    };
}
function toOrderResponse(order) {
    return {
        id: order.id,
        userId: order.userId,
        status: order.status,
        totalAmount: order.totalAmount,
        items: order.items.map(toOrderItemResponse),
        createdAt: order.createdAt,
    };
}
function toOrderListItemResponse(order) {
    return {
        id: order.id,
        status: order.status,
        totalAmount: order.totalAmount,
        items: order.items.map(toOrderItemResponse),
        createdAt: order.createdAt,
    };
}
