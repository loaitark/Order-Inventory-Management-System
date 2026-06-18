import { logInfo, logWarn } from '@utils/logger';
import { ProductError, ProductErrorCodes } from '@utils/errors';
import {
  CreateProductDto,
  UpdateProductDto,
  ProductFilters,
  ProductPagination,
  PaginationMeta,
  toProductResponse,
  ProductResponseDto,
  ProductListResponseDto,
  DeleteProductResponseDto,
} from '../dto/product.dto';
import { ProductEntity } from '../entities/product.entity';
import { ProductRepository, productRepository } from '../repositories/product.repository';

export class ProductService {
  constructor(private readonly products: ProductRepository = productRepository) {}

  async createProduct(data: CreateProductDto): Promise<ProductEntity> {
    const existing = await this.products.findBySku(data.sku);
    if (existing) {
      throw new ProductError('SKU already exists', ProductErrorCodes.DUPLICATE_SKU, 409);
    }

    const product = await this.products.create({
      sku: data.sku,
      name: data.name,
      price: data.price,
      stockQuantity: data.stockQuantity ?? 0,
    });

    logInfo('Product created', { productId: product.id, sku: product.sku });
    return product;
  }

  async updateProduct(id: string, data: UpdateProductDto): Promise<ProductEntity> {
    const product = await this.products.findById(id);
    if (!product) {
      logWarn('Product not found for update', { productId: id });
      throw new ProductError('Product not found', ProductErrorCodes.PRODUCT_NOT_FOUND, 404);
    }

    if (data.price !== undefined && data.price <= 0) {
      throw new ProductError('Price must be greater than 0', ProductErrorCodes.INVALID_PRICE, 400);
    }

    if (data.stockQuantity !== undefined) {
      if (data.stockQuantity < 0 || !Number.isInteger(data.stockQuantity)) {
        throw new ProductError(
          'Stock quantity must be a non-negative integer',
          ProductErrorCodes.INVALID_STOCK,
          400,
        );
      }
    }

    const updated = await this.products.update(id, data);
    logInfo('Product updated', { productId: id, fields: Object.keys(data) });
    return updated;
  }

  async softDeleteProduct(id: string): Promise<DeleteProductResponseDto> {
    const product = await this.products.findById(id);
    if (!product) {
      logWarn('Product not found for deletion', { productId: id });
      throw new ProductError('Product not found', ProductErrorCodes.PRODUCT_NOT_FOUND, 404);
    }

    if (product.isDeleted) {
      throw new ProductError(
        'Product is already deleted',
        ProductErrorCodes.PRODUCT_ALREADY_DELETED,
        409,
      );
    }

    const hadOrders = await this.products.checkHistoricalOrders(id);
    await this.products.softDelete(id);

    logInfo('Product deleted', { productId: id, isDeleted: true, hadOrders });
    return { id, isDeleted: true };
  }

  async getProducts(
    filters: ProductFilters,
    pagination: ProductPagination,
  ): Promise<ProductListResponseDto> {
    const { items, total } = await this.products.findAll(filters, pagination);

    const totalPages = Math.ceil(total / pagination.limit) || 0;
    const paginationMeta: PaginationMeta = {
      page: pagination.page,
      limit: pagination.limit,
      totalItems: total,
      totalPages,
      hasNext: pagination.page < totalPages,
      hasPrev: pagination.page > 1,
    };

    return {
      items: items.map(toProductResponse),
      pagination: paginationMeta,
    };
  }

  async getProductById(id: string): Promise<ProductEntity> {
    const product = await this.products.findById(id);
    if (!product) {
      logWarn('Product not found', { productId: id });
      throw new ProductError('Product not found', ProductErrorCodes.PRODUCT_NOT_FOUND, 404);
    }
    return product;
  }

  formatProductResponse(product: ProductEntity): ProductResponseDto {
    return toProductResponse(product);
  }
}

export const productService = new ProductService();
