"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.orderService = exports.OrderService = void 0;
const client_1 = require("@prisma/client");
const client_2 = require("../../../database/client");
const index_1 = require("../../../config/index");
const queue_1 = require("../../queue");
const logger_1 = require("../../../utils/logger");
const errors_1 = require("../../../utils/errors");
const order_dto_1 = require("../dto/order.dto");
const order_repository_1 = require("../repositories/order.repository");
const inventory_service_1 = require("./inventory.service");
class OrderService {
    constructor(orders = order_repository_1.orderRepository, inventory = inventory_service_1.inventoryService) {
        this.orders = orders;
        this.inventory = inventory;
    }
    async createOrder(userId, userEmail, data, correlationId) {
        (0, logger_1.logInfo)('Order creation attempt', { userId });
        const aggregatedItems = this.aggregateItems(data.items);
        if (aggregatedItems.length === 0) {
            throw new errors_1.OrderError('Order must contain at least one item', errors_1.OrderErrorCodes.INVALID_ITEMS, 400);
        }
        let lastError;
        const maxRetries = index_1.orderConfig.stockConflictMaxRetries;
        for (let attempt = 0; attempt < maxRetries; attempt++) {
            try {
                const order = await this.executeCreateOrderTransaction(userId, aggregatedItems);
                const response = (0, order_dto_1.toOrderResponse)(order);
                await this.queueBackgroundJobs(userId, userEmail, response, correlationId);
                (0, logger_1.logInfo)('Order created successfully', {
                    orderId: order.id,
                    userId,
                    totalAmount: order.totalAmount,
                });
                return response;
            }
            catch (error) {
                lastError = error;
                if (error instanceof errors_1.OrderError &&
                    (error.errorCode === errors_1.OrderErrorCodes.STOCK_CONFLICT ||
                        error.errorCode === errors_1.OrderErrorCodes.INSUFFICIENT_STOCK) &&
                    attempt < maxRetries - 1) {
                    (0, logger_1.logWarn)('Retrying order creation after stock conflict', {
                        attempt: attempt + 1,
                        maxRetries,
                    });
                    await sleep(50 * (attempt + 1));
                    continue;
                }
                (0, logger_1.logError)('Order creation failed', error, { userId });
                throw error;
            }
        }
        throw lastError;
    }
    async getOrders(userId, filters, pagination) {
        const { items, total } = await this.orders.findAll(userId, filters, pagination);
        const totalPages = Math.ceil(total / pagination.limit) || 0;
        const paginationMeta = {
            page: pagination.page,
            limit: pagination.limit,
            totalItems: total,
            totalPages,
            hasNext: pagination.page < totalPages,
            hasPrev: pagination.page > 1,
        };
        return {
            items: items.map(order_dto_1.toOrderListItemResponse),
            pagination: paginationMeta,
        };
    }
    async getOrderById(userId, orderId) {
        const order = await this.orders.findById(orderId, userId);
        if (!order) {
            const exists = await this.orders.findByIdOnly(orderId);
            if (exists && exists.userId !== userId) {
                throw new errors_1.ForbiddenError('You do not have access to this order');
            }
            throw new errors_1.OrderError('Order not found', errors_1.OrderErrorCodes.ORDER_NOT_FOUND, 404);
        }
        return (0, order_dto_1.toOrderResponse)(order);
    }
    async updateOrderStatus(userId, orderId, data, userEmail, correlationId) {
        const existing = await this.orders.findById(orderId, userId);
        if (!existing) {
            const order = await this.orders.findByIdOnly(orderId);
            if (order && order.userId !== userId) {
                throw new errors_1.ForbiddenError('You do not have access to this order');
            }
            throw new errors_1.OrderError('Order not found', errors_1.OrderErrorCodes.ORDER_NOT_FOUND, 404);
        }
        this.validateStatusTransition(existing.status, data.status);
        const updated = await client_2.prisma.$transaction(async (tx) => {
            if (data.status === 'CANCELLED') {
                const stockItems = existing.items.map((item) => ({
                    productId: item.productId,
                    quantity: item.quantity,
                }));
                await this.inventory.restoreStock(tx, stockItems);
            }
            return this.orders.updateStatus(tx, orderId, data.status);
        });
        (0, logger_1.logInfo)('Order status updated', {
            orderId,
            previousStatus: existing.status,
            newStatus: data.status,
        });
        await this.queueStatusChangeJobs(userId, orderId, data.status, userEmail, correlationId);
        return (0, order_dto_1.toOrderResponse)(updated);
    }
    async queueStatusChangeJobs(userId, orderId, status, userEmail, correlationId) {
        try {
            if (status === 'COMPLETED') {
                await queue_1.orderProducer.publishOrderCompleted(orderId, userId, userEmail, correlationId);
            }
            else if (status === 'CANCELLED') {
                await queue_1.orderProducer.publishOrderCancelled(orderId, userId, userEmail, correlationId);
            }
        }
        catch (error) {
            (0, logger_1.logError)('Failed to enqueue order status change job', error, { orderId, status });
        }
    }
    async executeCreateOrderTransaction(userId, items) {
        return client_2.prisma.$transaction(async (tx) => {
            const insufficient = await this.inventory.checkAvailability(tx, items);
            if (insufficient.length > 0) {
                throw new errors_1.OrderError('Insufficient stock for one or more products', errors_1.OrderErrorCodes.INSUFFICIENT_STOCK, 409, { items: insufficient });
            }
            const priceMap = await this.inventory.deductStock(tx, items);
            let totalAmount = 0;
            const orderItems = items.map((item) => {
                const price = priceMap.get(item.productId);
                if (price === undefined) {
                    throw new errors_1.OrderError('Product not found', errors_1.OrderErrorCodes.PRODUCT_NOT_FOUND, 404);
                }
                totalAmount += price * item.quantity;
                return {
                    productId: item.productId,
                    quantity: item.quantity,
                    priceAtPurchase: price,
                };
            });
            return this.orders.create(tx, {
                userId,
                status: client_1.OrderStatus.PENDING,
                totalAmount: Math.round(totalAmount * 100) / 100,
                items: orderItems,
            });
        });
    }
    validateStatusTransition(currentStatus, newStatus) {
        if (currentStatus !== client_1.OrderStatus.PENDING) {
            throw new errors_1.OrderError(`Cannot change order status from ${currentStatus}`, errors_1.OrderErrorCodes.INVALID_STATUS_TRANSITION, 400);
        }
        if (newStatus !== 'COMPLETED' && newStatus !== 'CANCELLED') {
            throw new errors_1.OrderError('Invalid status transition', errors_1.OrderErrorCodes.INVALID_STATUS_TRANSITION, 400);
        }
    }
    aggregateItems(items) {
        const map = new Map();
        for (const item of items) {
            const current = map.get(item.productId) ?? 0;
            map.set(item.productId, current + item.quantity);
        }
        return Array.from(map.entries()).map(([productId, quantity]) => ({
            productId,
            quantity,
        }));
    }
    async queueBackgroundJobs(userId, userEmail, order, correlationId) {
        try {
            await queue_1.orderProducer.publishOrderCreated({
                orderId: order.id,
                userId,
                userEmail,
                items: order.items.map((item) => ({
                    productId: item.productId,
                    quantity: item.quantity,
                    priceAtPurchase: item.priceAtPurchase,
                })),
                totalAmount: order.totalAmount,
                orderDetails: order,
            }, correlationId);
            (0, logger_1.logInfo)('Order created job enqueued', { orderId: order.id });
        }
        catch (error) {
            (0, logger_1.logError)('Failed to enqueue background jobs', error, { orderId: order.id });
        }
    }
}
exports.OrderService = OrderService;
function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}
exports.orderService = new OrderService();
