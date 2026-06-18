import { Request, Response, NextFunction } from 'express';
import { orderService } from '../services/order.service';
import {
  CreateOrderInput,
  OrderFiltersInput,
  OrderIdParam,
  UpdateOrderStatusInput,
} from '../validations/order.validation';

export class OrderController {
  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const body = req.body as CreateOrderInput;
      const userId = req.user!.id;
      const userEmail = req.user!.email;

      const order = await orderService.createOrder(
        userId,
        userEmail,
        body,
        req.correlationId,
      );

      res.status(201).json({ success: true, data: order });
    } catch (error) {
      next(error);
    }
  }

  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const query = req.validatedQuery as OrderFiltersInput;
      const userId = req.user!.id;

      const result = await orderService.getOrders(
        userId,
        {
          status: query.status,
          startDate: query.startDate ? new Date(query.startDate) : undefined,
          endDate: query.endDate ? new Date(query.endDate) : undefined,
          minTotal: query.minTotal,
          maxTotal: query.maxTotal,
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
      const { id } = req.validatedParams as OrderIdParam;
      const userId = req.user!.id;

      const order = await orderService.getOrderById(userId, id);
      res.status(200).json({ success: true, data: order });
    } catch (error) {
      next(error);
    }
  }

  async updateStatus(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.validatedParams as OrderIdParam;
      const body = req.body as UpdateOrderStatusInput;
      const userId = req.user!.id;

      const order = await orderService.updateOrderStatus(
        userId,
        id,
        body,
        req.user!.email,
        req.correlationId,
      );
      res.status(200).json({ success: true, data: order });
    } catch (error) {
      next(error);
    }
  }
}

export const orderController = new OrderController();
