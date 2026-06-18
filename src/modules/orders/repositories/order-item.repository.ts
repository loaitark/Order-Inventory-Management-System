import { Prisma } from '@prisma/client';
import { prisma } from '@database/client';
import { OrderItemEntity, toOrderItemEntity } from '../entities/order.entity';

export interface CreateOrderItemData {
  orderId: string;
  productId: string;
  quantity: number;
  priceAtPurchase: number;
}

type TransactionClient = Prisma.TransactionClient;

export class OrderItemRepository {
  async createMany(
    tx: TransactionClient,
    items: CreateOrderItemData[],
  ): Promise<OrderItemEntity[]> {
    const created = await Promise.all(
      items.map((item) =>
        tx.orderItem.create({
          data: {
            orderId: item.orderId,
            productId: item.productId,
            quantity: item.quantity,
            priceAtPurchase: item.priceAtPurchase,
          },
        }),
      ),
    );

    return created.map(toOrderItemEntity);
  }

  async findByOrderId(orderId: string): Promise<OrderItemEntity[]> {
    const items = await prisma.orderItem.findMany({
      where: { orderId },
      include: {
        product: {
          select: { id: true, sku: true, name: true },
        },
      },
    });
    return items.map(toOrderItemEntity);
  }

  async findByOrderIdInTx(
    tx: TransactionClient,
    orderId: string,
  ): Promise<OrderItemEntity[]> {
    const items = await tx.orderItem.findMany({
      where: { orderId },
      include: {
        product: {
          select: { id: true, sku: true, name: true },
        },
      },
    });

    return items.map(toOrderItemEntity);
  }
}

export const orderItemRepository = new OrderItemRepository();
