import { Request, Response, NextFunction } from 'express';
import { productService } from '../services/product.service';
import {
  CreateProductInput,
  UpdateProductInput,
  ProductIdParam,
  ListProductsQuery,
} from '../validations/product.validation';

export class ProductController {
  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = req.body as CreateProductInput;
      const product = await productService.createProduct(body);
      res.status(201).json({
        success: true,
        data: productService.formatProductResponse(product),
      });
    } catch (error) {
      next(error);
    }
  }

  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = req.validatedQuery as ListProductsQuery;
      const result = await productService.getProducts(
        {
          search: query.search,
          minPrice: query.minPrice,
          maxPrice: query.maxPrice,
          inStock: query.inStock,
          sortBy: query.sortBy,
          sortOrder: query.sortOrder,
        },
        { page: query.page, limit: query.limit },
      );
      res.status(200).json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.validatedParams as ProductIdParam;
      const product = await productService.getProductById(id);
      res.status(200).json({
        success: true,
        data: productService.formatProductResponse(product),
      });
    } catch (error) {
      next(error);
    }
  }

  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.validatedParams as ProductIdParam;
      const body = req.body as UpdateProductInput;
      const product = await productService.updateProduct(id, body);
      res.status(200).json({
        success: true,
        data: productService.formatProductResponse(product),
      });
    } catch (error) {
      next(error);
    }
  }

  async delete(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.validatedParams as ProductIdParam;
      const result = await productService.softDeleteProduct(id);
      res.status(200).json({
        success: true,
        message: 'Product deleted successfully',
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
}

export const productController = new ProductController();
