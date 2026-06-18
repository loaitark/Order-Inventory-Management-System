import { OrderStatus } from '@prisma/client';
import { OrderEntity, OrderItemEntity } from '../entities/order.entity';

export interface CreateOrderItemDto {
  productId: string;
  quantity: number;
}

export interface CreateOrderDto {
  items: CreateOrderItemDto[];
}

export interface OrderItemResponseDto {
  productId: string;
  quantity: number;
  priceAtPurchase: number;
}

export interface OrderResponseDto {
  id: string;
  userId: string;
  status: OrderStatus;
  totalAmount: number;
  items: OrderItemResponseDto[];
  createdAt: Date;
}

export interface OrderListItemResponseDto {
  id: string;
  status: OrderStatus;
  totalAmount: number;
  items: OrderItemResponseDto[];
  createdAt: Date;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface OrderListResponseDto {
  items: OrderListItemResponseDto[];
  pagination: PaginationMeta;
}

export interface OrderFilters {
  status?: OrderStatus;
  startDate?: Date;
  endDate?: Date;
  minTotal?: number;
  maxTotal?: number;
}

export interface OrderPagination {
  page: number;
  limit: number;
}

export interface UpdateOrderStatusDto {
  status: 'COMPLETED' | 'CANCELLED';
}

export function toOrderItemResponse(item: OrderItemEntity): OrderItemResponseDto {
  return {
    productId: item.productId,
    quantity: item.quantity,
    priceAtPurchase: item.priceAtPurchase,
  };
}

export function toOrderResponse(order: OrderEntity): OrderResponseDto {
  return {
    id: order.id,
    userId: order.userId,
    status: order.status,
    totalAmount: order.totalAmount,
    items: order.items.map(toOrderItemResponse),
    createdAt: order.createdAt,
  };
}

export function toOrderListItemResponse(order: OrderEntity): OrderListItemResponseDto {
  return {
    id: order.id,
    status: order.status,
    totalAmount: order.totalAmount,
    items: order.items.map(toOrderItemResponse),
    createdAt: order.createdAt,
  };
}
