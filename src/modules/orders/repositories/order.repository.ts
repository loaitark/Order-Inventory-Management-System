import { OrderStatus, Prisma } from '@prisma/client';
import { prisma } from '@database/client';
import { OrderEntity, toOrderEntity } from '../entities/order.entity';
import { OrderFilters, OrderPagination } from '../dto/order.dto';
import { CreateOrderItemData, OrderItemRepository, orderItemRepository } from './order-item.repository';

export interface CreateOrderData {
  userId: string;
  status: OrderStatus;
  totalAmount: number;
  items: Omit<CreateOrderItemData, 'orderId'>[];
}

type TransactionClient = Prisma.TransactionClient;

function buildWhereClause(userId: string, filters: OrderFilters): Prisma.OrderWhereInput {
  const where: Prisma.OrderWhereInput = { userId };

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
} as const;

export class OrderRepository {
  constructor(private readonly orderItems: OrderItemRepository = orderItemRepository) {}

  async create(tx: TransactionClient, data: CreateOrderData): Promise<OrderEntity> {
    const order = await tx.order.create({
      data: {
        userId: data.userId,
        status: data.status,
        totalAmount: data.totalAmount,
      },
    });

    await this.orderItems.createMany(
      tx,
      data.items.map((item) => ({
        orderId: order.id,
        productId: item.productId,
        quantity: item.quantity,
        priceAtPurchase: item.priceAtPurchase,
      })),
    );

    const fullOrder = await tx.order.findUniqueOrThrow({
      where: { id: order.id },
      include: orderInclude,
    });

    return toOrderEntity(fullOrder);
  }

  async findById(id: string, userId: string): Promise<OrderEntity | null> {
    const order = await prisma.order.findFirst({
      where: { id, userId },
      include: orderInclude,
    });

    return order ? toOrderEntity(order) : null;
  }

  async findByIdOnly(id: string): Promise<OrderEntity | null> {
    const order = await prisma.order.findUnique({
      where: { id },
      include: orderInclude,
    });

    return order ? toOrderEntity(order) : null;
  }

  async findAll(
    userId: string,
    filters: OrderFilters,
    pagination: OrderPagination,
  ): Promise<{ items: OrderEntity[]; total: number }> {
    const where = buildWhereClause(userId, filters);
    const skip = (pagination.page - 1) * pagination.limit;

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        include: orderInclude,
        orderBy: { createdAt: 'desc' },
        skip,
        take: pagination.limit,
      }),
      prisma.order.count({ where }),
    ]);

    return {
      items: orders.map(toOrderEntity),
      total,
    };
  }

  async updateStatus(
    tx: TransactionClient,
    id: string,
    status: OrderStatus,
  ): Promise<OrderEntity> {
    const order = await tx.order.update({
      where: { id },
      data: { status },
      include: orderInclude,
    });

    return toOrderEntity(order);
  }
}

export const orderRepository = new OrderRepository();
