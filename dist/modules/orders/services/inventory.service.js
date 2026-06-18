"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.inventoryService = exports.InventoryService = void 0;
const logger_1 = require("../../../utils/logger");
const errors_1 = require("../../../utils/errors");
const inventory_repository_1 = require("../repositories/inventory.repository");
class InventoryService {
    constructor(inventory = inventory_repository_1.inventoryRepository) {
        this.inventory = inventory;
    }
    async checkAvailability(tx, items) {
        const insufficient = [];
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
            (0, logger_1.logWarn)('Insufficient stock detected', { insufficient });
        }
        return insufficient;
    }
    async deductStock(tx, items) {
        try {
            const lockedProducts = await this.inventory.batchDeductStock(tx, items);
            const priceMap = new Map();
            for (const product of lockedProducts) {
                priceMap.set(product.id, product.price);
            }
            return priceMap;
        }
        catch (error) {
            if (error instanceof Error) {
                if (error.message === 'INSUFFICIENT_STOCK') {
                    throw new errors_1.OrderError('Insufficient stock for one or more products', errors_1.OrderErrorCodes.INSUFFICIENT_STOCK, 409);
                }
                if (error.message === 'PRODUCT_NOT_FOUND') {
                    throw new errors_1.OrderError('Product not found', errors_1.OrderErrorCodes.PRODUCT_NOT_FOUND, 404);
                }
                if (error.message === 'STOCK_DEDUCT_FAILED') {
                    (0, logger_1.logError)('Race condition detected during stock deduction', error);
                    throw new errors_1.OrderError('Stock conflict due to concurrent order', errors_1.OrderErrorCodes.STOCK_CONFLICT, 409);
                }
            }
            throw error;
        }
    }
    async restoreStock(tx, items) {
        for (const item of items) {
            await this.inventory.restoreStock(tx, item.productId, item.quantity);
            (0, logger_1.logDebug)('Stock restored for cancelled order', {
                productId: item.productId,
                quantity: item.quantity,
            });
        }
    }
    async handleConcurrentRequests(tx, productId, requestedQuantity) {
        const { available, stock } = await this.inventory.checkStock(tx, productId, requestedQuantity);
        if (!available) {
            (0, logger_1.logError)('Concurrent stock conflict', undefined, {
                productId,
                requestedQuantity,
                available: stock,
            });
            return { success: false, available: stock };
        }
        return { success: true, available: stock };
    }
}
exports.InventoryService = InventoryService;
exports.inventoryService = new InventoryService();
