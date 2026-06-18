"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const order_service_1 = require("../services/order.service");
const errors_1 = require("../../../utils/errors");
jest.mock('@database/client', () => ({
    prisma: {
        $transaction: jest.fn(),
    },
}));
jest.mock('@modules/queue', () => ({
    orderProducer: {
        publishOrderCreated: jest.fn().mockResolvedValue('job-1'),
        publishOrderCompleted: jest.fn().mockResolvedValue('job-2'),
        publishOrderCancelled: jest.fn().mockResolvedValue('job-3'),
    },
}));
jest.mock('@config/index', () => ({
    orderConfig: { stockConflictMaxRetries: 3 },
}));
jest.mock('@utils/logger', () => ({
    logInfo: jest.fn(),
    logWarn: jest.fn(),
    logError: jest.fn(),
}));
const client_2 = require("../../../database/client");
const queue_1 = require("../../queue");
const mockTransaction = client_2.prisma.$transaction;
describe('OrderService', () => {
    const userId = 'user-1';
    const userEmail = 'user@example.com';
    const baseOrder = {
        id: 'order-1',
        userId,
        status: client_1.OrderStatus.PENDING,
        totalAmount: 224.98,
        createdAt: new Date('2026-01-01'),
        updatedAt: new Date('2026-01-01'),
        items: [
            {
                id: 'item-1',
                orderId: 'order-1',
                productId: 'product-1',
                quantity: 2,
                priceAtPurchase: 99.99,
                createdAt: new Date('2026-01-01'),
                updatedAt: new Date('2026-01-01'),
            },
            {
                id: 'item-2',
                orderId: 'order-1',
                productId: 'product-2',
                quantity: 1,
                priceAtPurchase: 25.0,
                createdAt: new Date('2026-01-01'),
                updatedAt: new Date('2026-01-01'),
            },
        ],
    };
    let orders;
    let inventory;
    let orderService;
    beforeEach(() => {
        jest.clearAllMocks();
        orders = {
            create: jest.fn(),
            findAll: jest.fn(),
            findById: jest.fn(),
            findByIdOnly: jest.fn(),
            updateStatus: jest.fn(),
        };
        inventory = {
            checkAvailability: jest.fn(),
            deductStock: jest.fn(),
            restoreStock: jest.fn(),
            handleConcurrentRequests: jest.fn(),
        };
        orderService = new order_service_1.OrderService(orders, inventory);
        mockTransaction.mockImplementation(async (callback) => callback({}));
    });
    describe('createOrder', () => {
        it('creates order with valid items and deducts stock', async () => {
            inventory.checkAvailability.mockResolvedValue([]);
            inventory.deductStock.mockResolvedValue(new Map([
                ['product-1', 99.99],
                ['product-2', 25.0],
            ]));
            orders.create.mockResolvedValue(baseOrder);
            const result = await orderService.createOrder(userId, userEmail, {
                items: [
                    { productId: 'product-1', quantity: 2 },
                    { productId: 'product-2', quantity: 1 },
                ],
            });
            expect(result.id).toBe('order-1');
            expect(result.status).toBe(client_1.OrderStatus.PENDING);
            expect(result.totalAmount).toBe(224.98);
            expect(result.items).toHaveLength(2);
            expect(orders.create).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({
                userId,
                status: client_1.OrderStatus.PENDING,
                totalAmount: 224.98,
            }));
            expect(queue_1.orderProducer.publishOrderCreated).toHaveBeenCalled();
        });
        it('aggregates duplicate product items', async () => {
            inventory.checkAvailability.mockResolvedValue([]);
            inventory.deductStock.mockResolvedValue(new Map([['product-1', 10.0]]));
            orders.create.mockResolvedValue({
                ...baseOrder,
                totalAmount: 30,
                items: [
                    {
                        ...baseOrder.items[0],
                        quantity: 3,
                        priceAtPurchase: 10,
                    },
                ],
            });
            await orderService.createOrder(userId, userEmail, {
                items: [
                    { productId: 'product-1', quantity: 1 },
                    { productId: 'product-1', quantity: 2 },
                ],
            });
            expect(inventory.checkAvailability).toHaveBeenCalledWith(expect.anything(), [
                { productId: 'product-1', quantity: 3 },
            ]);
        });
        it('throws ORD_007 for empty items', async () => {
            await expect(orderService.createOrder(userId, userEmail, { items: [] })).rejects.toMatchObject({ errorCode: errors_1.OrderErrorCodes.INVALID_ITEMS, statusCode: 400 });
        });
        it('throws ORD_001 when stock is insufficient', async () => {
            inventory.checkAvailability.mockResolvedValue([
                { productId: 'product-1', requested: 100, available: 5 },
            ]);
            await expect(orderService.createOrder(userId, userEmail, {
                items: [{ productId: 'product-1', quantity: 100 }],
            })).rejects.toMatchObject({
                errorCode: errors_1.OrderErrorCodes.INSUFFICIENT_STOCK,
                statusCode: 409,
            });
        });
        it('throws ORD_002 when product price is missing after deduction', async () => {
            inventory.checkAvailability.mockResolvedValue([]);
            inventory.deductStock.mockResolvedValue(new Map());
            await expect(orderService.createOrder(userId, userEmail, {
                items: [{ productId: 'product-1', quantity: 1 }],
            })).rejects.toMatchObject({
                errorCode: errors_1.OrderErrorCodes.PRODUCT_NOT_FOUND,
                statusCode: 404,
            });
        });
        it('retries on stock conflict then succeeds', async () => {
            inventory.checkAvailability
                .mockResolvedValueOnce([])
                .mockResolvedValueOnce([]);
            inventory.deductStock
                .mockRejectedValueOnce(new errors_1.OrderError('Stock conflict', errors_1.OrderErrorCodes.STOCK_CONFLICT, 409))
                .mockResolvedValueOnce(new Map([['product-1', 10.0]]));
            orders.create.mockResolvedValue({
                ...baseOrder,
                totalAmount: 10,
                items: [{ ...baseOrder.items[0], quantity: 1, priceAtPurchase: 10 }],
            });
            const result = await orderService.createOrder(userId, userEmail, {
                items: [{ productId: 'product-1', quantity: 1 }],
            });
            expect(result.totalAmount).toBe(10);
            expect(mockTransaction).toHaveBeenCalledTimes(2);
        });
    });
    describe('getOrders', () => {
        it('returns paginated orders for user', async () => {
            orders.findAll.mockResolvedValue({ items: [baseOrder], total: 1 });
            const result = await orderService.getOrders(userId, { status: client_1.OrderStatus.PENDING }, { page: 1, limit: 10 });
            expect(result.items).toHaveLength(1);
            expect(result.pagination.totalItems).toBe(1);
            expect(orders.findAll).toHaveBeenCalledWith(userId, { status: client_1.OrderStatus.PENDING }, { page: 1, limit: 10 });
        });
    });
    describe('getOrderById', () => {
        it('returns order when user owns it', async () => {
            orders.findById.mockResolvedValue(baseOrder);
            const result = await orderService.getOrderById(userId, 'order-1');
            expect(result.id).toBe('order-1');
            expect(result.items).toHaveLength(2);
        });
        it('throws ORD_003 when order not found', async () => {
            orders.findById.mockResolvedValue(null);
            orders.findByIdOnly.mockResolvedValue(null);
            await expect(orderService.getOrderById(userId, 'missing')).rejects.toMatchObject({
                errorCode: errors_1.OrderErrorCodes.ORDER_NOT_FOUND,
                statusCode: 404,
            });
        });
        it('throws ForbiddenError when accessing another users order', async () => {
            orders.findById.mockResolvedValue(null);
            orders.findByIdOnly.mockResolvedValue({ ...baseOrder, userId: 'other-user' });
            await expect(orderService.getOrderById(userId, 'order-1')).rejects.toBeInstanceOf(errors_1.ForbiddenError);
        });
    });
    describe('updateOrderStatus', () => {
        it('updates PENDING order to COMPLETED', async () => {
            orders.findById.mockResolvedValue(baseOrder);
            orders.updateStatus.mockResolvedValue({ ...baseOrder, status: client_1.OrderStatus.COMPLETED });
            const result = await orderService.updateOrderStatus(userId, 'order-1', {
                status: 'COMPLETED',
            });
            expect(result.status).toBe(client_1.OrderStatus.COMPLETED);
            expect(queue_1.orderProducer.publishOrderCompleted).toHaveBeenCalledWith('order-1', userId, undefined, undefined);
            expect(inventory.restoreStock).not.toHaveBeenCalled();
        });
        it('restores stock when cancelling order', async () => {
            orders.findById.mockResolvedValue(baseOrder);
            orders.updateStatus.mockResolvedValue({ ...baseOrder, status: client_1.OrderStatus.CANCELLED });
            const result = await orderService.updateOrderStatus(userId, 'order-1', { status: 'CANCELLED' }, userEmail);
            expect(result.status).toBe(client_1.OrderStatus.CANCELLED);
            expect(inventory.restoreStock).toHaveBeenCalledWith(expect.anything(), [
                { productId: 'product-1', quantity: 2 },
                { productId: 'product-2', quantity: 1 },
            ]);
            expect(queue_1.orderProducer.publishOrderCancelled).toHaveBeenCalledWith('order-1', userId, userEmail, undefined);
        });
        it('throws ORD_004 for invalid status transition', async () => {
            orders.findById.mockResolvedValue({ ...baseOrder, status: client_1.OrderStatus.COMPLETED });
            await expect(orderService.updateOrderStatus(userId, 'order-1', { status: 'CANCELLED' })).rejects.toMatchObject({
                errorCode: errors_1.OrderErrorCodes.INVALID_STATUS_TRANSITION,
                statusCode: 400,
            });
        });
        it('throws ORD_003 when order not found', async () => {
            orders.findById.mockResolvedValue(null);
            orders.findByIdOnly.mockResolvedValue(null);
            await expect(orderService.updateOrderStatus(userId, 'missing', { status: 'COMPLETED' })).rejects.toMatchObject({
                errorCode: errors_1.OrderErrorCodes.ORDER_NOT_FOUND,
                statusCode: 404,
            });
        });
    });
});
