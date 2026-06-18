import { Prisma } from '@prisma/client';
import { prisma } from '@database/client';
import { ProductEntity, toProductEntity } from '../entities/product.entity';
import { ProductFilters, ProductPagination } from '../dto/product.dto';

export interface CreateProductData {
  sku: string;
  name: string;
  price: number;
  stockQuantity: number;
}

export interface UpdateProductData {
  price?: number;
  stockQuantity?: number;
}

function buildWhereClause(filters: ProductFilters): Prisma.ProductWhereInput {
  const where: Prisma.ProductWhereInput = {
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
  } else if (filters.inStock === false) {
    where.stockQuantity = 0;
  }

  return where;
}

export class ProductRepository {
  async findById(id: string): Promise<ProductEntity | null> {
    const product = await prisma.product.findUnique({ where: { id } });
    return product ? toProductEntity(product) : null;
  }

  async findBySku(sku: string): Promise<ProductEntity | null> {
    const product = await prisma.product.findUnique({ where: { sku } });
    return product ? toProductEntity(product) : null;
  }

  async findAll(
    filters: ProductFilters,
    pagination: ProductPagination,
  ): Promise<{ items: ProductEntity[]; total: number }> {
    const where = buildWhereClause(filters);
    const skip = (pagination.page - 1) * pagination.limit;
    const orderBy = { [filters.sortBy]: filters.sortOrder } as Prisma.ProductOrderByWithRelationInput;

    const [products, total] = await Promise.all([
      prisma.product.findMany({
        where,
        orderBy,
        skip,
        take: pagination.limit,
      }),
      prisma.product.count({ where }),
    ]);

    return {
      items: products.map(toProductEntity),
      total,
    };
  }

  async create(data: CreateProductData): Promise<ProductEntity> {
    const product = await prisma.product.create({
      data: {
        sku: data.sku,
        name: data.name,
        price: data.price,
        stockQuantity: data.stockQuantity,
      },
    });
    return toProductEntity(product);
  }

  async update(id: string, data: UpdateProductData): Promise<ProductEntity> {
    const product = await prisma.product.update({
      where: { id },
      data,
    });
    return toProductEntity(product);
  }

  async softDelete(id: string): Promise<ProductEntity> {
    const product = await prisma.product.update({
      where: { id },
      data: { isDeleted: true },
    });
    return toProductEntity(product);
  }

  async checkHistoricalOrders(productId: string): Promise<boolean> {
    const count = await prisma.orderItem.count({ where: { productId } });
    return count > 0;
  }
}

export const productRepository = new ProductRepository();
