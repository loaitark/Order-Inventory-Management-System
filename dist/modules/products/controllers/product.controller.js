"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.productController = exports.ProductController = void 0;
const product_service_1 = require("../services/product.service");
class ProductController {
    async create(req, res, next) {
        try {
            const body = req.body;
            const product = await product_service_1.productService.createProduct(body);
            res.status(201).json({
                success: true,
                data: product_service_1.productService.formatProductResponse(product),
            });
        }
        catch (error) {
            next(error);
        }
    }
    async list(req, res, next) {
        try {
            const query = req.validatedQuery;
            const result = await product_service_1.productService.getProducts({
                search: query.search,
                minPrice: query.minPrice,
                maxPrice: query.maxPrice,
                inStock: query.inStock,
                sortBy: query.sortBy,
                sortOrder: query.sortOrder,
            }, { page: query.page, limit: query.limit });
            res.status(200).json({ success: true, data: result });
        }
        catch (error) {
            next(error);
        }
    }
    async getById(req, res, next) {
        try {
            const { id } = req.validatedParams;
            const product = await product_service_1.productService.getProductById(id);
            res.status(200).json({
                success: true,
                data: product_service_1.productService.formatProductResponse(product),
            });
        }
        catch (error) {
            next(error);
        }
    }
    async update(req, res, next) {
        try {
            const { id } = req.validatedParams;
            const body = req.body;
            const product = await product_service_1.productService.updateProduct(id, body);
            res.status(200).json({
                success: true,
                data: product_service_1.productService.formatProductResponse(product),
            });
        }
        catch (error) {
            next(error);
        }
    }
    async delete(req, res, next) {
        try {
            const { id } = req.validatedParams;
            const result = await product_service_1.productService.softDeleteProduct(id);
            res.status(200).json({
                success: true,
                message: 'Product deleted successfully',
                data: result,
            });
        }
        catch (error) {
            next(error);
        }
    }
}
exports.ProductController = ProductController;
exports.productController = new ProductController();
