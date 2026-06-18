import { Router } from 'express';
import { validate } from '@middleware/validate.middleware';
import { authGuard, optionalAuth } from '@modules/auth/middleware/auth.middleware';
import { productController } from './controllers/product.controller';
import {
  createProductSchema,
  updateProductSchema,
  productIdParamSchema,
  listProductsQuerySchema,
} from './validations/product.validation';

const productRouter = Router();

productRouter.post(
  '/api/products',
  authGuard,
  validate(createProductSchema),
  productController.create.bind(productController),
);

productRouter.get(
  '/api/products',
  optionalAuth,
  validate(listProductsQuerySchema, 'query'),
  productController.list.bind(productController),
);

productRouter.get(
  '/api/products/:id',
  optionalAuth,
  validate(productIdParamSchema, 'params'),
  productController.getById.bind(productController),
);

productRouter.put(
  '/api/products/:id',
  authGuard,
  validate(productIdParamSchema, 'params'),
  validate(updateProductSchema),
  productController.update.bind(productController),
);

productRouter.delete(
  '/api/products/:id',
  authGuard,
  validate(productIdParamSchema, 'params'),
  productController.delete.bind(productController),
);

export default productRouter;
