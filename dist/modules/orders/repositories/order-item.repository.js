"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.orderItemRepository = exports.OrderItemRepository = void 0;
const client_1 = require("../../../database/client");
const order_entity_1 = require("../entities/order.entity");
class OrderItemRepository {
    async createMany(tx, items) {
        const created = await Promise.all(items.map((item) => tx.orderItem.create({
            data: {
                orderId: item.orderId,
                productId: item.productId,
                quantity: item.quantity,
                priceAtPurchase: item.priceAtPurchase,
            },
        })));
        return created.map(order_entity_1.toOrderItemEntity);
    }
    async findByOrderId(orderId) {
        const items = await client_1.prisma.orderItem.findMany({
            where: { orderId },
            include: {
                product: {
                    select: { id: true, sku: true, name: true },
                },
            },
        });
        return items.map(order_entity_1.toOrderItemEntity);
    }
    async findByOrderIdInTx(tx, orderId) {
        const items = await tx.orderItem.findMany({
            where: { orderId },
            include: {
                product: {
                    select: { id: true, sku: true, name: true },
                },
            },
        });
        return items.map(order_entity_1.toOrderItemEntity);
    }
}
exports.OrderItemRepository = OrderItemRepository;
exports.orderItemRepository = new OrderItemRepository();
