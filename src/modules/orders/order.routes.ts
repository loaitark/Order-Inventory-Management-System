import { Router } from 'express';
import { validate } from '@middleware/validate.middleware';
import { authGuard } from '@modules/auth/middleware/auth.middleware';
import { idempotencyMiddleware } from '@modules/common/middleware/idempotency.middleware';
import { orderCreateRateLimiter } from '@modules/common/middleware/rate-limiter.middleware';
import { orderController } from './controllers/order.controller';
import {
  createOrderSchema,
  orderFiltersSchema,
  orderIdParamSchema,
  updateOrderStatusSchema,
} from './validations/order.validation';

const orderRouter = Router();

orderRouter.post(
  '/api/orders',
  authGuard,
  orderCreateRateLimiter,
  idempotencyMiddleware,
  validate(createOrderSchema),
  orderController.create.bind(orderController),
);

orderRouter.get(
  '/api/orders',
  authGuard,
  validate(orderFiltersSchema, 'query'),
  orderController.list.bind(orderController),
);

orderRouter.get(
  '/api/orders/:id',
  authGuard,
  validate(orderIdParamSchema, 'params'),
  orderController.getById.bind(orderController),
);

orderRouter.patch(
  '/api/orders/:id/status',
  authGuard,
  validate(orderIdParamSchema, 'params'),
  validate(updateOrderStatusSchema),
  orderController.updateStatus.bind(orderController),
);

export default orderRouter;
