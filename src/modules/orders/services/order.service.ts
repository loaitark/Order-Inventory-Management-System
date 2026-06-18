import { OrderStatus } from '@prisma/client';
import { prisma } from '@database/client';
import { orderConfig } from '@config/index';
import { orderProducer } from '@modules/queue';
import { logInfo, logError, logWarn } from '@utils/logger';
import { OrderError, OrderErrorCodes, ForbiddenError } from '@utils/errors';
import {
  CreateOrderDto,
  OrderFilters,
  OrderPagination,
  OrderListResponseDto,
  OrderResponseDto,
  PaginationMeta,
  toOrderResponse,
  toOrderListItemResponse,
  UpdateOrderStatusDto,
} from '../dto/order.dto';
import { OrderRepository, orderRepository } from '../repositories/order.repository';
import { InventoryService, inventoryService } from './inventory.service';
import { StockItem } from '../repositories/inventory.repository';

export class OrderService {
  constructor(
    private readonly orders: OrderRepository = orderRepository,
    private readonly inventory: InventoryService = inventoryService,
  ) {}

  async createOrder(
    userId: string,
    userEmail: string,
    data: CreateOrderDto,
    correlationId?: string,
  ): Promise<OrderResponseDto> {
    logInfo('Order creation attempt', { userId });

    const aggregatedItems = this.aggregateItems(data.items);
    if (aggregatedItems.length === 0) {
      throw new OrderError('Order must contain at least one item', OrderErrorCodes.INVALID_ITEMS, 400);
    }

    let lastError: unknown;
    const maxRetries = orderConfig.stockConflictMaxRetries;

    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        const order = await this.executeCreateOrderTransaction(userId, aggregatedItems);
        const response = toOrderResponse(order);

        await this.queueBackgroundJobs(userId, userEmail, response, correlationId);

        logInfo('Order created successfully', {
          orderId: order.id,
          userId,
          totalAmount: order.totalAmount,
        });

        return response;
      } catch (error) {
        lastError = error;

        if (
          error instanceof OrderError &&
          (error.errorCode === OrderErrorCodes.STOCK_CONFLICT ||
            error.errorCode === OrderErrorCodes.INSUFFICIENT_STOCK) &&
          attempt < maxRetries - 1
        ) {
          logWarn('Retrying order creation after stock conflict', {
            attempt: attempt + 1,
            maxRetries,
          });
          await sleep(50 * (attempt + 1));
          continue;
        }

        logError('Order creation failed', error, { userId });
        throw error;
      }
    }

    throw lastError;
  }

  async getOrders(
    userId: string,
    filters: OrderFilters,
    pagination: OrderPagination,
  ): Promise<OrderListResponseDto> {
    const { items, total } = await this.orders.findAll(userId, filters, pagination);

    const totalPages = Math.ceil(total / pagination.limit) || 0;
    const paginationMeta: PaginationMeta = {
      page: pagination.page,
      limit: pagination.limit,
      totalItems: total,
      totalPages,
      hasNext: pagination.page < totalPages,
      hasPrev: pagination.page > 1,
    };

    return {
      items: items.map(toOrderListItemResponse),
      pagination: paginationMeta,
    };
  }

  async getOrderById(userId: string, orderId: string): Promise<OrderResponseDto> {
    const order = await this.orders.findById(orderId, userId);

    if (!order) {
      const exists = await this.orders.findByIdOnly(orderId);
      if (exists && exists.userId !== userId) {
        throw new ForbiddenError('You do not have access to this order');
      }
      throw new OrderError('Order not found', OrderErrorCodes.ORDER_NOT_FOUND, 404);
    }

    return toOrderResponse(order);
  }

  async updateOrderStatus(
    userId: string,
    orderId: string,
    data: UpdateOrderStatusDto,
    userEmail?: string,
    correlationId?: string,
  ): Promise<OrderResponseDto> {
    const existing = await this.orders.findById(orderId, userId);

    if (!existing) {
      const order = await this.orders.findByIdOnly(orderId);
      if (order && order.userId !== userId) {
        throw new ForbiddenError('You do not have access to this order');
      }
      throw new OrderError('Order not found', OrderErrorCodes.ORDER_NOT_FOUND, 404);
    }

    this.validateStatusTransition(existing.status, data.status);

    const updated = await prisma.$transaction(async (tx) => {
      if (data.status === 'CANCELLED') {
        const stockItems: StockItem[] = existing.items.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
        }));
        await this.inventory.restoreStock(tx, stockItems);
      }

      return this.orders.updateStatus(tx, orderId, data.status as OrderStatus);
    });

    logInfo('Order status updated', {
      orderId,
      previousStatus: existing.status,
      newStatus: data.status,
    });

    await this.queueStatusChangeJobs(userId, orderId, data.status, userEmail, correlationId);

    return toOrderResponse(updated);
  }

  private async queueStatusChangeJobs(
    userId: string,
    orderId: string,
    status: 'COMPLETED' | 'CANCELLED',
    userEmail?: string,
    correlationId?: string,
  ): Promise<void> {
    try {
      if (status === 'COMPLETED') {
        await orderProducer.publishOrderCompleted(orderId, userId, userEmail, correlationId);
      } else if (status === 'CANCELLED') {
        await orderProducer.publishOrderCancelled(orderId, userId, userEmail, correlationId);
      }
    } catch (error) {
      logError('Failed to enqueue order status change job', error, { orderId, status });
    }
  }

  private async executeCreateOrderTransaction(userId: string, items: StockItem[]) {
    return prisma.$transaction(async (tx) => {
      const insufficient = await this.inventory.checkAvailability(tx, items);
      if (insufficient.length > 0) {
        throw new OrderError(
          'Insufficient stock for one or more products',
          OrderErrorCodes.INSUFFICIENT_STOCK,
          409,
          { items: insufficient },
        );
      }

      const priceMap = await this.inventory.deductStock(tx, items);

      let totalAmount = 0;
      const orderItems = items.map((item) => {
        const price = priceMap.get(item.productId);
        if (price === undefined) {
          throw new OrderError('Product not found', OrderErrorCodes.PRODUCT_NOT_FOUND, 404);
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
        status: OrderStatus.PENDING,
        totalAmount: Math.round(totalAmount * 100) / 100,
        items: orderItems,
      });
    });
  }

  private validateStatusTransition(
    currentStatus: OrderStatus,
    newStatus: 'COMPLETED' | 'CANCELLED',
  ): void {
    if (currentStatus !== OrderStatus.PENDING) {
      throw new OrderError(
        `Cannot change order status from ${currentStatus}`,
        OrderErrorCodes.INVALID_STATUS_TRANSITION,
        400,
      );
    }

    if (newStatus !== 'COMPLETED' && newStatus !== 'CANCELLED') {
      throw new OrderError(
        'Invalid status transition',
        OrderErrorCodes.INVALID_STATUS_TRANSITION,
        400,
      );
    }
  }

  private aggregateItems(items: CreateOrderDto['items']): StockItem[] {
    const map = new Map<string, number>();

    for (const item of items) {
      const current = map.get(item.productId) ?? 0;
      map.set(item.productId, current + item.quantity);
    }

    return Array.from(map.entries()).map(([productId, quantity]) => ({
      productId,
      quantity,
    }));
  }

  private async queueBackgroundJobs(
    userId: string,
    userEmail: string,
    order: OrderResponseDto,
    correlationId?: string,
  ): Promise<void> {
    try {
      await orderProducer.publishOrderCreated(
        {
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
        },
        correlationId,
      );

      logInfo('Order created job enqueued', { orderId: order.id });
    } catch (error) {
      logError('Failed to enqueue background jobs', error, { orderId: order.id });
    }
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export const orderService = new OrderService();
