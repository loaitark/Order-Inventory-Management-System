import { Decimal } from '@prisma/client/runtime/library';
import { OrderStatus } from '@prisma/client';

export interface OrderItemEntity {
  id: string;
  orderId: string;
  productId: string;
  quantity: number;
  priceAtPurchase: number;
  createdAt: Date;
  updatedAt: Date;
  product?: {
    id: string;
    sku: string;
    name: string;
  };
}

export interface OrderEntity {
  id: string;
  userId: string;
  status: OrderStatus;
  totalAmount: number;
  createdAt: Date;
  updatedAt: Date;
  items: OrderItemEntity[];
}

type PrismaOrderItemRecord = {
  id: string;
  orderId: string;
  productId: string;
  quantity: number;
  priceAtPurchase: Decimal;
  createdAt: Date;
  updatedAt: Date;
  product?: {
    id: string;
    sku: string;
    name: string;
  };
};

type PrismaOrderRecord = {
  id: string;
  userId: string;
  status: OrderStatus;
  totalAmount: Decimal;
  createdAt: Date;
  updatedAt: Date;
  orderItems?: PrismaOrderItemRecord[];
};

export function toOrderItemEntity(record: PrismaOrderItemRecord): OrderItemEntity {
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

export function toOrderEntity(record: PrismaOrderRecord): OrderEntity {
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
