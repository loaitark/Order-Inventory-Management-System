"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.orderController = exports.OrderController = void 0;
const order_service_1 = require("../services/order.service");
class OrderController {
    async create(req, res, next) {
        try {
            const body = req.body;
            const userId = req.user.id;
            const userEmail = req.user.email;
            const order = await order_service_1.orderService.createOrder(userId, userEmail, body, req.correlationId);
            res.status(201).json({ success: true, data: order });
        }
        catch (error) {
            next(error);
        }
    }
    async list(req, res, next) {
        try {
            const query = req.validatedQuery;
            const userId = req.user.id;
            const result = await order_service_1.orderService.getOrders(userId, {
                status: query.status,
                startDate: query.startDate ? new Date(query.startDate) : undefined,
                endDate: query.endDate ? new Date(query.endDate) : undefined,
                minTotal: query.minTotal,
                maxTotal: query.maxTotal,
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
            const userId = req.user.id;
            const order = await order_service_1.orderService.getOrderById(userId, id);
            res.status(200).json({ success: true, data: order });
        }
        catch (error) {
            next(error);
        }
    }
    async updateStatus(req, res, next) {
        try {
            const { id } = req.validatedParams;
            const body = req.body;
            const userId = req.user.id;
            const order = await order_service_1.orderService.updateOrderStatus(userId, id, body, req.user.email, req.correlationId);
            res.status(200).json({ success: true, data: order });
        }
        catch (error) {
            next(error);
        }
    }
}
exports.OrderController = OrderController;
exports.orderController = new OrderController();
