import { z } from 'zod';

export const createProductSchema = z.object({
  sku: z
    .string()
    .min(1, 'SKU is required')
    .max(50, 'SKU must be at most 50 characters')
    .regex(/^[A-Za-z0-9-]+$/, 'SKU must be alphanumeric with hyphens'),
  name: z
    .string()
    .min(3, 'Name must be at least 3 characters')
    .max(200, 'Name must be at most 200 characters'),
  price: z.number({ invalid_type_error: 'Price must be a number' }).positive('Price must be greater than 0'),
  stockQuantity: z
    .number({ invalid_type_error: 'Stock quantity must be a number' })
    .int('Stock quantity must be an integer')
    .nonnegative('Stock quantity must be >= 0')
    .optional()
    .default(0),
});

export const updateProductSchema = z
  .object({
    price: z
      .number({ invalid_type_error: 'Price must be a number' })
      .positive('Price must be greater than 0')
      .optional(),
    stockQuantity: z
      .number({ invalid_type_error: 'Stock quantity must be a number' })
      .int('Stock quantity must be an integer')
      .nonnegative('Stock quantity must be >= 0')
      .optional(),
  })
  .refine((data) => data.price !== undefined || data.stockQuantity !== undefined, {
    message: 'At least one of price or stockQuantity must be provided',
    path: ['price'],
  });

export const productIdParamSchema = z.object({
  id: z.string().uuid('Invalid product ID'),
});

export const listProductsQuerySchema = z
  .object({
    page: z.coerce.number().int().positive().optional().default(1),
    limit: z.coerce.number().int().positive().max(100).optional().default(10),
    search: z.string().optional(),
    minPrice: z.coerce.number().positive().optional(),
    maxPrice: z.coerce.number().positive().optional(),
    inStock: z
      .enum(['true', 'false'])
      .optional()
      .transform((val) => (val === undefined ? undefined : val === 'true')),
    sortBy: z.enum(['name', 'price', 'stockQuantity', 'createdAt']).optional().default('createdAt'),
    sortOrder: z.enum(['asc', 'desc']).optional().default('asc'),
  })
  .refine(
    (data) => {
      if (data.minPrice !== undefined && data.maxPrice !== undefined) {
        return data.minPrice <= data.maxPrice;
      }
      return true;
    },
    {
      message: 'minPrice must be less than or equal to maxPrice',
      path: ['minPrice'],
    },
  );

export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type ProductIdParam = z.infer<typeof productIdParamSchema>;
export type ListProductsQuery = z.infer<typeof listProductsQuerySchema>;
