"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.inventoryRepository = exports.InventoryRepository = void 0;
const logger_1 = require("../../../utils/logger");
class InventoryRepository {
    async lockProductForUpdate(tx, productId) {
        const rows = await tx.$queryRaw `
      SELECT id, stock_quantity, price, is_deleted
      FROM products
      WHERE id = ${productId}
      FOR UPDATE
    `;
        if (rows.length === 0) {
            return null;
        }
        const row = rows[0];
        const price = typeof row.price === 'object' && row.price !== null && 'toNumber' in row.price
            ? row.price.toNumber()
            : Number(row.price);
        return {
            id: row.id,
            stockQuantity: row.stock_quantity,
            price,
            isDeleted: row.is_deleted,
        };
    }
    async checkStock(tx, productId, quantity) {
        const product = await this.lockProductForUpdate(tx, productId);
        if (!product || product.isDeleted) {
            return { available: false, stock: 0 };
        }
        return { available: product.stockQuantity >= quantity, stock: product.stockQuantity };
    }
    async deductStock(tx, productId, quantity) {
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
        (0, logger_1.logDebug)('Stock deducted', { productId, quantity });
    }
    async restoreStock(tx, productId, quantity) {
        await tx.product.update({
            where: { id: productId },
            data: {
                stockQuantity: { increment: quantity },
            },
        });
        (0, logger_1.logDebug)('Stock restored', { productId, quantity });
    }
    async batchDeductStock(tx, items) {
        const sorted = [...items].sort((a, b) => a.productId.localeCompare(b.productId));
        const lockedProducts = [];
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
exports.InventoryRepository = InventoryRepository;
exports.inventoryRepository = new InventoryRepository();
