"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.orderRepository = exports.OrderRepository = void 0;
const client_1 = require("../../../database/client");
const order_entity_1 = require("../entities/order.entity");
const order_item_repository_1 = require("./order-item.repository");
function buildWhereClause(userId, filters) {
    const where = { userId };
    if (filters.status) {
        where.status = filters.status;
    }
    if (filters.startDate || filters.endDate) {
        where.createdAt = {};
        if (filters.startDate) {
            where.createdAt.gte = filters.startDate;
        }
        if (filters.endDate) {
            where.createdAt.lte = filters.endDate;
        }
    }
    if (filters.minTotal !== undefined || filters.maxTotal !== undefined) {
        where.totalAmount = {};
        if (filters.minTotal !== undefined) {
            where.totalAmount.gte = filters.minTotal;
        }
        if (filters.maxTotal !== undefined) {
            where.totalAmount.lte = filters.maxTotal;
        }
    }
    return where;
}
const orderInclude = {
    orderItems: {
        include: {
            product: {
                select: { id: true, sku: true, name: true },
            },
        },
    },
};
class OrderRepository {
    constructor(orderItems = order_item_repository_1.orderItemRepository) {
        this.orderItems = orderItems;
    }
    async create(tx, data) {
        const order = await tx.order.create({
            data: {
                userId: data.userId,
                status: data.status,
                totalAmount: data.totalAmount,
            },
        });
        await this.orderItems.createMany(tx, data.items.map((item) => ({
            orderId: order.id,
            productId: item.productId,
            quantity: item.quantity,
            priceAtPurchase: item.priceAtPurchase,
        })));
        const fullOrder = await tx.order.findUniqueOrThrow({
            where: { id: order.id },
            include: orderInclude,
        });
        return (0, order_entity_1.toOrderEntity)(fullOrder);
    }
    async findById(id, userId) {
        const order = await client_1.prisma.order.findFirst({
            where: { id, userId },
            include: orderInclude,
        });
        return order ? (0, order_entity_1.toOrderEntity)(order) : null;
    }
    async findByIdOnly(id) {
        const order = await client_1.prisma.order.findUnique({
            where: { id },
            include: orderInclude,
        });
        return order ? (0, order_entity_1.toOrderEntity)(order) : null;
    }
    async findAll(userId, filters, pagination) {
        const where = buildWhereClause(userId, filters);
        const skip = (pagination.page - 1) * pagination.limit;
        const [orders, total] = await Promise.all([
            client_1.prisma.order.findMany({
                where,
                include: orderInclude,
                orderBy: { createdAt: 'desc' },
                skip,
                take: pagination.limit,
            }),
            client_1.prisma.order.count({ where }),
        ]);
        return {
            items: orders.map(order_entity_1.toOrderEntity),
            total,
        };
    }
    async updateStatus(tx, id, status) {
        const order = await tx.order.update({
            where: { id },
            data: { status },
            include: orderInclude,
        });
        return (0, order_entity_1.toOrderEntity)(order);
    }
}
exports.OrderRepository = OrderRepository;
exports.orderRepository = new OrderRepository();
