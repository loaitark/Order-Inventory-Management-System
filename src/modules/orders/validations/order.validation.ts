import { z } from 'zod';

export const createOrderSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().uuid('Invalid product ID'),
        quantity: z
          .number({ invalid_type_error: 'Quantity must be a number' })
          .int('Quantity must be an integer')
          .positive('Quantity must be greater than 0'),
      }),
    )
    .min(1, 'At least one item required'),
});

export const orderFiltersSchema = z
  .object({
    page: z.coerce.number().int().positive().optional().default(1),
    limit: z.coerce.number().int().positive().max(100).optional().default(10),
    status: z.enum(['PENDING', 'COMPLETED', 'CANCELLED']).optional(),
    startDate: z.string().datetime({ message: 'Invalid startDate format' }).optional(),
    endDate: z.string().datetime({ message: 'Invalid endDate format' }).optional(),
    minTotal: z.coerce.number().positive().optional(),
    maxTotal: z.coerce.number().positive().optional(),
  })
  .refine(
    (data) => {
      if (data.startDate && data.endDate) {
        return new Date(data.startDate) <= new Date(data.endDate);
      }
      return true;
    },
    {
      message: 'startDate must be before or equal to endDate',
      path: ['startDate'],
    },
  )
  .refine(
    (data) => {
      if (data.minTotal !== undefined && data.maxTotal !== undefined) {
        return data.minTotal <= data.maxTotal;
      }
      return true;
    },
    {
      message: 'minTotal must be less than or equal to maxTotal',
      path: ['minTotal'],
    },
  );

export const orderIdParamSchema = z.object({
  id: z.string().uuid('Invalid order ID'),
});

export const updateOrderStatusSchema = z.object({
  status: z.enum(['COMPLETED', 'CANCELLED']),
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type OrderFiltersInput = z.infer<typeof orderFiltersSchema>;
export type OrderIdParam = z.infer<typeof orderIdParamSchema>;
export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusSchema>;
