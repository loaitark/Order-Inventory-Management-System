import { Prisma } from '@prisma/client';
import { logDebug, logError, logWarn } from '@utils/logger';
import { OrderError, OrderErrorCodes } from '@utils/errors';
import {
  InventoryRepository,
  StockItem,
  inventoryRepository,
} from '../repositories/inventory.repository';

export interface InsufficientStockItem {
  productId: string;
  requested: number;
  available: number;
}

type TransactionClient = Prisma.TransactionClient;

export class InventoryService {
  constructor(private readonly inventory: InventoryRepository = inventoryRepository) {}

  async checkAvailability(
    tx: TransactionClient,
    items: StockItem[],
  ): Promise<InsufficientStockItem[]> {
    const insufficient: InsufficientStockItem[] = [];

    for (const item of items) {
      const product = await this.inventory.lockProductForUpdate(tx, item.productId);

      if (!product || product.isDeleted) {
        insufficient.push({
          productId: item.productId,
          requested: item.quantity,
          available: 0,
        });
        continue;
      }

      if (product.stockQuantity < item.quantity) {
        insufficient.push({
          productId: item.productId,
          requested: item.quantity,
          available: product.stockQuantity,
        });
      }
    }

    if (insufficient.length > 0) {
      logWarn('Insufficient stock detected', { insufficient });
    }

    return insufficient;
  }

  async deductStock(tx: TransactionClient, items: StockItem[]): Promise<Map<string, number>> {
    try {
      const lockedProducts = await this.inventory.batchDeductStock(tx, items);
      const priceMap = new Map<string, number>();

      for (const product of lockedProducts) {
        priceMap.set(product.id, product.price);
      }

      return priceMap;
    } catch (error) {
      if (error instanceof Error) {
        if (error.message === 'INSUFFICIENT_STOCK') {
          throw new OrderError(
            'Insufficient stock for one or more products',
            OrderErrorCodes.INSUFFICIENT_STOCK,
            409,
          );
        }
        if (error.message === 'PRODUCT_NOT_FOUND') {
          throw new OrderError('Product not found', OrderErrorCodes.PRODUCT_NOT_FOUND, 404);
        }
        if (error.message === 'STOCK_DEDUCT_FAILED') {
          logError('Race condition detected during stock deduction', error);
          throw new OrderError(
            'Stock conflict due to concurrent order',
            OrderErrorCodes.STOCK_CONFLICT,
            409,
          );
        }
      }
      throw error;
    }
  }

  async restoreStock(tx: TransactionClient, items: StockItem[]): Promise<void> {
    for (const item of items) {
      await this.inventory.restoreStock(tx, item.productId, item.quantity);
      logDebug('Stock restored for cancelled order', {
        productId: item.productId,
        quantity: item.quantity,
      });
    }
  }

  async handleConcurrentRequests(
    tx: TransactionClient,
    productId: string,
    requestedQuantity: number,
  ): Promise<{ success: boolean; available: number }> {
    const { available, stock } = await this.inventory.checkStock(tx, productId, requestedQuantity);

    if (!available) {
      logError('Concurrent stock conflict', undefined, {
        productId,
        requestedQuantity,
        available: stock,
      });
      return { success: false, available: stock };
    }

    return { success: true, available: stock };
  }
}

export const inventoryService = new InventoryService();
