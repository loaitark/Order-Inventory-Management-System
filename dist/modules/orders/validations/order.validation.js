"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateOrderStatusSchema = exports.orderIdParamSchema = exports.orderFiltersSchema = exports.createOrderSchema = void 0;
const zod_1 = require("zod");
exports.createOrderSchema = zod_1.z.object({
    items: zod_1.z
        .array(zod_1.z.object({
        productId: zod_1.z.string().uuid('Invalid product ID'),
        quantity: zod_1.z
            .number({ invalid_type_error: 'Quantity must be a number' })
            .int('Quantity must be an integer')
            .positive('Quantity must be greater than 0'),
    }))
        .min(1, 'At least one item required'),
});
exports.orderFiltersSchema = zod_1.z
    .object({
    page: zod_1.z.coerce.number().int().positive().optional().default(1),
    limit: zod_1.z.coerce.number().int().positive().max(100).optional().default(10),
    status: zod_1.z.enum(['PENDING', 'COMPLETED', 'CANCELLED']).optional(),
    startDate: zod_1.z.string().datetime({ message: 'Invalid startDate format' }).optional(),
    endDate: zod_1.z.string().datetime({ message: 'Invalid endDate format' }).optional(),
    minTotal: zod_1.z.coerce.number().positive().optional(),
    maxTotal: zod_1.z.coerce.number().positive().optional(),
})
    .refine((data) => {
    if (data.startDate && data.endDate) {
        return new Date(data.startDate) <= new Date(data.endDate);
    }
    return true;
}, {
    message: 'startDate must be before or equal to endDate',
    path: ['startDate'],
})
    .refine((data) => {
    if (data.minTotal !== undefined && data.maxTotal !== undefined) {
        return data.minTotal <= data.maxTotal;
    }
    return true;
}, {
    message: 'minTotal must be less than or equal to maxTotal',
    path: ['minTotal'],
});
exports.orderIdParamSchema = zod_1.z.object({
    id: zod_1.z.string().uuid('Invalid order ID'),
});
exports.updateOrderStatusSchema = zod_1.z.object({
    status: zod_1.z.enum(['COMPLETED', 'CANCELLED']),
});
