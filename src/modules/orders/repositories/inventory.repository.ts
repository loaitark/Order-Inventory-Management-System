import { Prisma } from '@prisma/client';
import { logDebug } from '@utils/logger';

export interface StockItem {
  productId: string;
  quantity: number;
}

export interface LockedProduct {
  id: string;
  stockQuantity: number;
  price: number;
  isDeleted: boolean;
}

type TransactionClient = Prisma.TransactionClient;

export class InventoryRepository {
  async lockProductForUpdate(
    tx: TransactionClient,
    productId: string,
  ): Promise<LockedProduct | null> {
    const rows = await tx.$queryRaw<
      Array<{
        id: string;
        stock_quantity: number;
        price: Prisma.Decimal;
        is_deleted: boolean;
      }>
    >`
      SELECT id, stock_quantity, price, is_deleted
      FROM products
      WHERE id = ${productId}
      FOR UPDATE
    `;

    if (rows.length === 0) {
      return null;
    }

    const row = rows[0];
    const price =
      typeof row.price === 'object' && row.price !== null && 'toNumber' in row.price
        ? (row.price as Prisma.Decimal).toNumber()
        : Number(row.price);

    return {
      id: row.id,
      stockQuantity: row.stock_quantity,
      price,
      isDeleted: row.is_deleted,
    };
  }

  async checkStock(
    tx: TransactionClient,
    productId: string,
    quantity: number,
  ): Promise<{ available: boolean; stock: number }> {
    const product = await this.lockProductForUpdate(tx, productId);
    if (!product || product.isDeleted) {
      return { available: false, stock: 0 };
    }
    return { available: product.stockQuantity >= quantity, stock: product.stockQuantity };
  }

  async deductStock(
    tx: TransactionClient,
    productId: string,
    quantity: number,
  ): Promise<void> {
    const result = await tx.product.updateMany({
      where: {
        id: productId,
        isDeleted: false,
        stockQuantity: { gte: quantity },
      },
      data: {
        stockQuantity: { decrement: quantity },
      },
    });

    if (result.count === 0) {
      throw new Error('STOCK_DEDUCT_FAILED');
    }

    logDebug('Stock deducted', { productId, quantity });
  }

  async restoreStock(
    tx: TransactionClient,
    productId: string,
    quantity: number,
  ): Promise<void> {
    await tx.product.update({
      where: { id: productId },
      data: {
        stockQuantity: { increment: quantity },
      },
    });

    logDebug('Stock restored', { productId, quantity });
  }

  async batchDeductStock(tx: TransactionClient, items: StockItem[]): Promise<LockedProduct[]> {
    const sorted = [...items].sort((a, b) => a.productId.localeCompare(b.productId));
    const lockedProducts: LockedProduct[] = [];

    for (const item of sorted) {
      const product = await this.lockProductForUpdate(tx, item.productId);

      if (!product || product.isDeleted) {
        throw new Error('PRODUCT_NOT_FOUND');
      }

      if (product.stockQuantity < item.quantity) {
        throw new Error('INSUFFICIENT_STOCK');
      }

      lockedProducts.push(product);
      await this.deductStock(tx, item.productId, item.quantity);
    }

    return lockedProducts;
  }
}

export const inventoryRepository = new InventoryRepository();
