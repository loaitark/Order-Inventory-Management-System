"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.productService = exports.ProductService = void 0;
const logger_1 = require("../../../utils/logger");
const errors_1 = require("../../../utils/errors");
const product_dto_1 = require("../dto/product.dto");
const product_repository_1 = require("../repositories/product.repository");
class ProductService {
    constructor(products = product_repository_1.productRepository) {
        this.products = products;
    }
    async createProduct(data) {
        const existing = await this.products.findBySku(data.sku);
        if (existing) {
            throw new errors_1.ProductError('SKU already exists', errors_1.ProductErrorCodes.DUPLICATE_SKU, 409);
        }
        const product = await this.products.create({
            sku: data.sku,
            name: data.name,
            price: data.price,
            stockQuantity: data.stockQuantity ?? 0,
        });
        (0, logger_1.logInfo)('Product created', { productId: product.id, sku: product.sku });
        return product;
    }
    async updateProduct(id, data) {
        const product = await this.products.findById(id);
        if (!product) {
            (0, logger_1.logWarn)('Product not found for update', { productId: id });
            throw new errors_1.ProductError('Product not found', errors_1.ProductErrorCodes.PRODUCT_NOT_FOUND, 404);
        }
        if (data.price !== undefined && data.price <= 0) {
            throw new errors_1.ProductError('Price must be greater than 0', errors_1.ProductErrorCodes.INVALID_PRICE, 400);
        }
        if (data.stockQuantity !== undefined) {
            if (data.stockQuantity < 0 || !Number.isInteger(data.stockQuantity)) {
                throw new errors_1.ProductError('Stock quantity must be a non-negative integer', errors_1.ProductErrorCodes.INVALID_STOCK, 400);
            }
        }
        const updated = await this.products.update(id, data);
        (0, logger_1.logInfo)('Product updated', { productId: id, fields: Object.keys(data) });
        return updated;
    }
    async softDeleteProduct(id) {
        const product = await this.products.findById(id);
        if (!product) {
            (0, logger_1.logWarn)('Product not found for deletion', { productId: id });
            throw new errors_1.ProductError('Product not found', errors_1.ProductErrorCodes.PRODUCT_NOT_FOUND, 404);
        }
        if (product.isDeleted) {
            throw new errors_1.ProductError('Product is already deleted', errors_1.ProductErrorCodes.PRODUCT_ALREADY_DELETED, 409);
        }
        const hadOrders = await this.products.checkHistoricalOrders(id);
        await this.products.softDelete(id);
        (0, logger_1.logInfo)('Product deleted', { productId: id, isDeleted: true, hadOrders });
        return { id, isDeleted: true };
    }
    async getProducts(filters, pagination) {
        const { items, total } = await this.products.findAll(filters, pagination);
        const totalPages = Math.ceil(total / pagination.limit) || 0;
        const paginationMeta = {
            page: pagination.page,
            limit: pagination.limit,
            totalItems: total,
            totalPages,
            hasNext: pagination.page < totalPages,
            hasPrev: pagination.page > 1,
        };
        return {
            items: items.map(product_dto_1.toProductResponse),
            pagination: paginationMeta,
        };
    }
    async getProductById(id) {
        const product = await this.products.findById(id);
        if (!product) {
            (0, logger_1.logWarn)('Product not found', { productId: id });
            throw new errors_1.ProductError('Product not found', errors_1.ProductErrorCodes.PRODUCT_NOT_FOUND, 404);
        }
        return product;
    }
    formatProductResponse(product) {
        return (0, product_dto_1.toProductResponse)(product);
    }
}
exports.ProductService = ProductService;
exports.productService = new ProductService();
