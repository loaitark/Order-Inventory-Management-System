"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.productRepository = exports.ProductRepository = void 0;
const client_1 = require("../../../database/client");
const product_entity_1 = require("../entities/product.entity");
function buildWhereClause(filters) {
    const where = {
        isDeleted: false,
    };
    if (filters.search) {
        where.OR = [
            { name: { contains: filters.search, mode: 'insensitive' } },
            { sku: { contains: filters.search, mode: 'insensitive' } },
        ];
    }
    if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
        where.price = {};
        if (filters.minPrice !== undefined) {
            where.price.gte = filters.minPrice;
        }
        if (filters.maxPrice !== undefined) {
            where.price.lte = filters.maxPrice;
        }
    }
    if (filters.inStock === true) {
        where.stockQuantity = { gt: 0 };
    }
    else if (filters.inStock === false) {
        where.stockQuantity = 0;
    }
    return where;
}
class ProductRepository {
    async findById(id) {
        const product = await client_1.prisma.product.findUnique({ where: { id } });
        return product ? (0, product_entity_1.toProductEntity)(product) : null;
    }
    async findBySku(sku) {
        const product = await client_1.prisma.product.findUnique({ where: { sku } });
        return product ? (0, product_entity_1.toProductEntity)(product) : null;
    }
    async findAll(filters, pagination) {
        const where = buildWhereClause(filters);
        const skip = (pagination.page - 1) * pagination.limit;
        const orderBy = { [filters.sortBy]: filters.sortOrder };
        const [products, total] = await Promise.all([
            client_1.prisma.product.findMany({
                where,
                orderBy,
                skip,
                take: pagination.limit,
            }),
            client_1.prisma.product.count({ where }),
        ]);
        return {
            items: products.map(product_entity_1.toProductEntity),
            total,
        };
    }
    async create(data) {
        const product = await client_1.prisma.product.create({
            data: {
                sku: data.sku,
                name: data.name,
                price: data.price,
                stockQuantity: data.stockQuantity,
            },
        });
        return (0, product_entity_1.toProductEntity)(product);
    }
    async update(id, data) {
        const product = await client_1.prisma.product.update({
            where: { id },
            data,
        });
        return (0, product_entity_1.toProductEntity)(product);
    }
    async softDelete(id) {
        const product = await client_1.prisma.product.update({
            where: { id },
            data: { isDeleted: true },
        });
        return (0, product_entity_1.toProductEntity)(product);
    }
    async checkHistoricalOrders(productId) {
        const count = await client_1.prisma.orderItem.count({ where: { productId } });
        return count > 0;
    }
}
exports.ProductRepository = ProductRepository;
exports.productRepository = new ProductRepository();
