import { ProductEntity } from '../entities/product.entity';

export interface CreateProductDto {
  sku: string;
  name: string;
  price: number;
  stockQuantity?: number;
}

export interface UpdateProductDto {
  price?: number;
  stockQuantity?: number;
}

export interface ProductResponseDto {
  id: string;
  sku: string;
  name: string;
  price: number;
  stockQuantity: number;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface ProductListResponseDto {
  items: ProductResponseDto[];
  pagination: PaginationMeta;
}

export interface DeleteProductResponseDto {
  id: string;
  isDeleted: boolean;
}

export interface ProductFilters {
  search?: string;
  minPrice?: number;
  maxPrice?: number;
  inStock?: boolean;
  sortBy: 'name' | 'price' | 'stockQuantity' | 'createdAt';
  sortOrder: 'asc' | 'desc';
}

export interface ProductPagination {
  page: number;
  limit: number;
}

export function toProductResponse(product: ProductEntity): ProductResponseDto {
  return {
    id: product.id,
    sku: product.sku,
    name: product.name,
    price: product.price,
    stockQuantity: product.stockQuantity,
    isDeleted: product.isDeleted,
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };
}
