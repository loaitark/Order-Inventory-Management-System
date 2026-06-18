import { ProductService } from '../services/product.service';
import { ProductRepository } from '../repositories/product.repository';
import { ProductErrorCodes } from '@utils/errors';
import { ProductEntity } from '../entities/product.entity';

jest.mock('@utils/logger', () => ({
  logInfo: jest.fn(),
  logWarn: jest.fn(),
}));

describe('ProductService', () => {
  const baseProduct: ProductEntity = {
    id: 'prod-1',
    sku: 'PRD-001',
    name: 'Test Laptop',
    price: 999.99,
    stockQuantity: 50,
    isDeleted: false,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
  };

  let products: jest.Mocked<ProductRepository>;
  let productService: ProductService;

  beforeEach(() => {
    products = {
      findById: jest.fn(),
      findBySku: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      softDelete: jest.fn(),
      checkHistoricalOrders: jest.fn(),
      findAll: jest.fn(),
    } as unknown as jest.Mocked<ProductRepository>;

    productService = new ProductService(products);
  });

  describe('createProduct', () => {
    it('creates product with valid data', async () => {
      products.findBySku.mockResolvedValue(null);
      products.create.mockResolvedValue(baseProduct);

      const result = await productService.createProduct({
        sku: 'PRD-001',
        name: 'Test Laptop',
        price: 999.99,
        stockQuantity: 50,
      });

      expect(result).toEqual(baseProduct);
      expect(products.create).toHaveBeenCalledWith({
        sku: 'PRD-001',
        name: 'Test Laptop',
        price: 999.99,
        stockQuantity: 50,
      });
    });

    it('throws PROD_003 when SKU already exists', async () => {
      products.findBySku.mockResolvedValue(baseProduct);

      await expect(
        productService.createProduct({
          sku: 'PRD-001',
          name: 'Another Laptop',
          price: 899.99,
          stockQuantity: 30,
        }),
      ).rejects.toMatchObject({ errorCode: ProductErrorCodes.DUPLICATE_SKU, statusCode: 409 });
    });

    it('defaults stockQuantity to 0 when not provided', async () => {
      products.findBySku.mockResolvedValue(null);
      products.create.mockResolvedValue({ ...baseProduct, stockQuantity: 0 });

      await productService.createProduct({
        sku: 'PRD-002',
        name: 'Test Mouse',
        price: 25.0,
      });

      expect(products.create).toHaveBeenCalledWith(
        expect.objectContaining({ stockQuantity: 0 }),
      );
    });
  });

  describe('updateProduct', () => {
    it('updates price', async () => {
      products.findById.mockResolvedValue(baseProduct);
      products.update.mockResolvedValue({ ...baseProduct, price: 1099.99 });

      const result = await productService.updateProduct('prod-1', { price: 1099.99 });
      expect(result.price).toBe(1099.99);
    });

    it('updates stock quantity', async () => {
      products.findById.mockResolvedValue(baseProduct);
      products.update.mockResolvedValue({ ...baseProduct, stockQuantity: 100 });

      const result = await productService.updateProduct('prod-1', { stockQuantity: 100 });
      expect(result.stockQuantity).toBe(100);
    });

    it('updates both price and stock', async () => {
      products.findById.mockResolvedValue(baseProduct);
      products.update.mockResolvedValue({ ...baseProduct, price: 500, stockQuantity: 10 });

      const result = await productService.updateProduct('prod-1', {
        price: 500,
        stockQuantity: 10,
      });
      expect(result.price).toBe(500);
      expect(result.stockQuantity).toBe(10);
    });

    it('throws PROD_001 when product not found', async () => {
      products.findById.mockResolvedValue(null);

      await expect(
        productService.updateProduct('missing', { price: 10 }),
      ).rejects.toMatchObject({ errorCode: ProductErrorCodes.PRODUCT_NOT_FOUND, statusCode: 404 });
    });

    it('throws PROD_004 when price <= 0', async () => {
      products.findById.mockResolvedValue(baseProduct);

      await expect(
        productService.updateProduct('prod-1', { price: 0 }),
      ).rejects.toMatchObject({ errorCode: ProductErrorCodes.INVALID_PRICE, statusCode: 400 });
    });

    it('throws PROD_005 when stock is negative', async () => {
      products.findById.mockResolvedValue(baseProduct);

      await expect(
        productService.updateProduct('prod-1', { stockQuantity: -1 }),
      ).rejects.toMatchObject({ errorCode: ProductErrorCodes.INVALID_STOCK, statusCode: 400 });
    });

    it('throws PROD_005 when stock is not an integer', async () => {
      products.findById.mockResolvedValue(baseProduct);

      await expect(
        productService.updateProduct('prod-1', { stockQuantity: 1.5 }),
      ).rejects.toMatchObject({ errorCode: ProductErrorCodes.INVALID_STOCK, statusCode: 400 });
    });
  });

  describe('softDeleteProduct', () => {
    it('soft deletes product and returns confirmation', async () => {
      products.findById.mockResolvedValue(baseProduct);
      products.checkHistoricalOrders.mockResolvedValue(false);
      products.softDelete.mockResolvedValue({ ...baseProduct, isDeleted: true });

      const result = await productService.softDeleteProduct('prod-1');

      expect(result).toEqual({ id: 'prod-1', isDeleted: true });
      expect(products.softDelete).toHaveBeenCalledWith('prod-1');
    });

    it('allows soft delete even when product has historical orders', async () => {
      products.findById.mockResolvedValue(baseProduct);
      products.checkHistoricalOrders.mockResolvedValue(true);
      products.softDelete.mockResolvedValue({ ...baseProduct, isDeleted: true });

      const result = await productService.softDeleteProduct('prod-1');
      expect(result.isDeleted).toBe(true);
    });

    it('throws PROD_001 when product not found', async () => {
      products.findById.mockResolvedValue(null);

      await expect(productService.softDeleteProduct('missing')).rejects.toMatchObject({
        errorCode: ProductErrorCodes.PRODUCT_NOT_FOUND,
        statusCode: 404,
      });
    });

    it('throws PROD_002 when product is already deleted', async () => {
      products.findById.mockResolvedValue({ ...baseProduct, isDeleted: true });

      await expect(productService.softDeleteProduct('prod-1')).rejects.toMatchObject({
        errorCode: ProductErrorCodes.PRODUCT_ALREADY_DELETED,
        statusCode: 409,
      });
    });
  });

  describe('getProducts', () => {
    it('returns paginated products with metadata', async () => {
      products.findAll.mockResolvedValue({ items: [baseProduct], total: 1 });

      const result = await productService.getProducts(
        { sortBy: 'name', sortOrder: 'asc' },
        { page: 1, limit: 10 },
      );

      expect(result.items).toHaveLength(1);
      expect(result.items[0].sku).toBe('PRD-001');
      expect(result.pagination).toEqual({
        page: 1,
        limit: 10,
        totalItems: 1,
        totalPages: 1,
        hasNext: false,
        hasPrev: false,
      });
    });

    it('passes filters to repository', async () => {
      products.findAll.mockResolvedValue({ items: [], total: 0 });

      const filters = {
        search: 'laptop',
        minPrice: 100,
        maxPrice: 2000,
        inStock: true,
        sortBy: 'price' as const,
        sortOrder: 'desc' as const,
      };

      await productService.getProducts(filters, { page: 2, limit: 5 });

      expect(products.findAll).toHaveBeenCalledWith(filters, { page: 2, limit: 5 });
    });
  });

  describe('getProductById', () => {
    it('returns product by id', async () => {
      products.findById.mockResolvedValue(baseProduct);

      const result = await productService.getProductById('prod-1');
      expect(result).toEqual(baseProduct);
    });

    it('throws PROD_001 when product not found', async () => {
      products.findById.mockResolvedValue(null);

      await expect(productService.getProductById('missing')).rejects.toMatchObject({
        errorCode: ProductErrorCodes.PRODUCT_NOT_FOUND,
        statusCode: 404,
      });
    });
  });

  describe('formatProductResponse', () => {
    it('maps entity to response DTO', () => {
      const response = productService.formatProductResponse(baseProduct);
      expect(response).toEqual({
        id: baseProduct.id,
        sku: baseProduct.sku,
        name: baseProduct.name,
        price: baseProduct.price,
        stockQuantity: baseProduct.stockQuantity,
        isDeleted: baseProduct.isDeleted,
        createdAt: baseProduct.createdAt,
        updatedAt: baseProduct.updatedAt,
      });
    });
  });
});
