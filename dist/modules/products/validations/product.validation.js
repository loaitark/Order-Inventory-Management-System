"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.listProductsQuerySchema = exports.productIdParamSchema = exports.updateProductSchema = exports.createProductSchema = void 0;
const zod_1 = require("zod");
exports.createProductSchema = zod_1.z.object({
    sku: zod_1.z
        .string()
        .min(1, 'SKU is required')
        .max(50, 'SKU must be at most 50 characters')
        .regex(/^[A-Za-z0-9-]+$/, 'SKU must be alphanumeric with hyphens'),
    name: zod_1.z
        .string()
        .min(3, 'Name must be at least 3 characters')
        .max(200, 'Name must be at most 200 characters'),
    price: zod_1.z.number({ invalid_type_error: 'Price must be a number' }).positive('Price must be greater than 0'),
    stockQuantity: zod_1.z
        .number({ invalid_type_error: 'Stock quantity must be a number' })
        .int('Stock quantity must be an integer')
        .nonnegative('Stock quantity must be >= 0')
        .optional()
        .default(0),
});
exports.updateProductSchema = zod_1.z
    .object({
    price: zod_1.z
        .number({ invalid_type_error: 'Price must be a number' })
        .positive('Price must be greater than 0')
        .optional(),
    stockQuantity: zod_1.z
        .number({ invalid_type_error: 'Stock quantity must be a number' })
        .int('Stock quantity must be an integer')
        .nonnegative('Stock quantity must be >= 0')
        .optional(),
})
    .refine((data) => data.price !== undefined || data.stockQuantity !== undefined, {
    message: 'At least one of price or stockQuantity must be provided',
    path: ['price'],
});
exports.productIdParamSchema = zod_1.z.object({
    id: zod_1.z.string().uuid('Invalid product ID'),
});
exports.listProductsQuerySchema = zod_1.z
    .object({
    page: zod_1.z.coerce.number().int().positive().optional().default(1),
    limit: zod_1.z.coerce.number().int().positive().max(100).optional().default(10),
    search: zod_1.z.string().optional(),
    minPrice: zod_1.z.coerce.number().positive().optional(),
    maxPrice: zod_1.z.coerce.number().positive().optional(),
    inStock: zod_1.z
        .enum(['true', 'false'])
        .optional()
        .transform((val) => (val === undefined ? undefined : val === 'true')),
    sortBy: zod_1.z.enum(['name', 'price', 'stockQuantity', 'createdAt']).optional().default('createdAt'),
    sortOrder: zod_1.z.enum(['asc', 'desc']).optional().default('asc'),
})
    .refine((data) => {
    if (data.minPrice !== undefined && data.maxPrice !== undefined) {
        return data.minPrice <= data.maxPrice;
    }
    return true;
}, {
    message: 'minPrice must be less than or equal to maxPrice',
    path: ['minPrice'],
});
