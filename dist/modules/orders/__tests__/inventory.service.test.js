"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const inventory_service_1 = require("../services/inventory.service");
const errors_1 = require("../../../utils/errors");
jest.mock('@utils/logger', () => ({
    logDebug: jest.fn(),
    logError: jest.fn(),
    logWarn: jest.fn(),
}));
describe('InventoryService', () => {
    const mockTx = {};
    const product1 = {
        id: 'product-1',
        stockQuantity: 50,
        price: 99.99,
        isDeleted: false,
    };
    const product2 = {
        id: 'product-2',
        stockQuantity: 10,
        price: 25.0,
        isDeleted: false,
    };
    let inventory;
    let inventoryService;
    beforeEach(() => {
        inventory = {
            lockProductForUpdate: jest.fn(),
            checkStock: jest.fn(),
            deductStock: jest.fn(),
            restoreStock: jest.fn(),
            batchDeductStock: jest.fn(),
        };
        inventoryService = new inventory_service_1.InventoryService(inventory);
    });
    describe('checkAvailability', () => {
        it('returns empty array when all items have sufficient stock', async () => {
            inventory.lockProductForUpdate.mockResolvedValue(product1);
            const items = [{ productId: 'product-1', quantity: 2 }];
            const result = await inventoryService.checkAvailability(mockTx, items);
            expect(result).toEqual([]);
            expect(inventory.lockProductForUpdate).toHaveBeenCalledWith(mockTx, 'product-1');
        });
        it('returns insufficient items with available stock', async () => {
            inventory.lockProductForUpdate.mockResolvedValue(product1);
            const items = [{ productId: 'product-1', quantity: 100 }];
            const result = await inventoryService.checkAvailability(mockTx, items);
            expect(result).toEqual([
                { productId: 'product-1', requested: 100, available: 50 },
            ]);
        });
        it('treats missing product as zero available stock', async () => {
            inventory.lockProductForUpdate.mockResolvedValue(null);
            const items = [{ productId: 'missing', quantity: 1 }];
            const result = await inventoryService.checkAvailability(mockTx, items);
            expect(result).toEqual([{ productId: 'missing', requested: 1, available: 0 }]);
        });
        it('treats soft-deleted product as zero available stock', async () => {
            inventory.lockProductForUpdate.mockResolvedValue({ ...product1, isDeleted: true });
            const items = [{ productId: 'product-1', quantity: 1 }];
            const result = await inventoryService.checkAvailability(mockTx, items);
            expect(result).toEqual([{ productId: 'product-1', requested: 1, available: 0 }]);
        });
        it('checks multiple products', async () => {
            inventory.lockProductForUpdate
                .mockResolvedValueOnce(product1)
                .mockResolvedValueOnce(product2);
            const items = [
                { productId: 'product-1', quantity: 2 },
                { productId: 'product-2', quantity: 5 },
            ];
            const result = await inventoryService.checkAvailability(mockTx, items);
            expect(result).toEqual([]);
        });
    });
    describe('deductStock', () => {
        it('returns price map after successful deduction', async () => {
            inventory.batchDeductStock.mockResolvedValue([product1, product2]);
            const items = [
                { productId: 'product-1', quantity: 2 },
                { productId: 'product-2', quantity: 1 },
            ];
            const priceMap = await inventoryService.deductStock(mockTx, items);
            expect(priceMap.get('product-1')).toBe(99.99);
            expect(priceMap.get('product-2')).toBe(25.0);
            expect(inventory.batchDeductStock).toHaveBeenCalledWith(mockTx, items);
        });
        it('throws ORD_001 on insufficient stock', async () => {
            inventory.batchDeductStock.mockRejectedValue(new Error('INSUFFICIENT_STOCK'));
            await expect(inventoryService.deductStock(mockTx, [{ productId: 'product-1', quantity: 100 }])).rejects.toMatchObject({
                errorCode: errors_1.OrderErrorCodes.INSUFFICIENT_STOCK,
                statusCode: 409,
            });
        });
        it('throws ORD_002 on product not found', async () => {
            inventory.batchDeductStock.mockRejectedValue(new Error('PRODUCT_NOT_FOUND'));
            await expect(inventoryService.deductStock(mockTx, [{ productId: 'missing', quantity: 1 }])).rejects.toMatchObject({
                errorCode: errors_1.OrderErrorCodes.PRODUCT_NOT_FOUND,
                statusCode: 404,
            });
        });
        it('throws ORD_006 on stock deduct race condition', async () => {
            inventory.batchDeductStock.mockRejectedValue(new Error('STOCK_DEDUCT_FAILED'));
            await expect(inventoryService.deductStock(mockTx, [{ productId: 'product-1', quantity: 1 }])).rejects.toMatchObject({
                errorCode: errors_1.OrderErrorCodes.STOCK_CONFLICT,
                statusCode: 409,
            });
        });
    });
    describe('restoreStock', () => {
        it('restores stock for each item', async () => {
            const items = [
                { productId: 'product-1', quantity: 2 },
                { productId: 'product-2', quantity: 1 },
            ];
            await inventoryService.restoreStock(mockTx, items);
            expect(inventory.restoreStock).toHaveBeenCalledTimes(2);
            expect(inventory.restoreStock).toHaveBeenCalledWith(mockTx, 'product-1', 2);
            expect(inventory.restoreStock).toHaveBeenCalledWith(mockTx, 'product-2', 1);
        });
    });
    describe('handleConcurrentRequests', () => {
        it('returns success when stock is available', async () => {
            inventory.checkStock.mockResolvedValue({ available: true, stock: 50 });
            const result = await inventoryService.handleConcurrentRequests(mockTx, 'product-1', 2);
            expect(result).toEqual({ success: true, available: 50 });
        });
        it('returns failure when stock is insufficient', async () => {
            inventory.checkStock.mockResolvedValue({ available: false, stock: 1 });
            const result = await inventoryService.handleConcurrentRequests(mockTx, 'product-1', 5);
            expect(result).toEqual({ success: false, available: 1 });
        });
    });
});
