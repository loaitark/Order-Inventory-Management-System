"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.orderProducer = exports.OrderProducer = void 0;
const uuid_1 = require("uuid");
const producer_1 = require("../../../queue/producer");
const logger_1 = require("../../../utils/logger");
const queue_config_1 = require("../config/queue.config");
const job_service_1 = require("../services/job.service");
const job_types_1 = require("../types/job.types");
function createJob(type, payload, options) {
    return {
        id: (0, uuid_1.v4)(),
        type,
        payload,
        timestamp: new Date().toISOString(),
        retryCount: options.retryCount ?? 0,
        correlationId: options.correlationId ?? (0, uuid_1.v4)(),
        userId: options.userId,
        orderId: options.orderId,
    };
}
async function publishJob(job) {
    await (0, producer_1.publishMessage)(queue_config_1.queueConfig.orderQueue.name, job, {
        correlationId: job.correlationId,
        messageId: job.id,
        retryCount: job.retryCount,
    });
    job_service_1.jobService.trackJob(job, queue_config_1.queueConfig.orderQueue.name);
    (0, logger_1.logInfo)('Job published', {
        jobId: job.id,
        jobType: job.type,
        orderId: job.orderId,
        userId: job.userId,
        retryCount: job.retryCount,
        queue: queue_config_1.queueConfig.orderQueue.name,
    });
    return job.id;
}
class OrderProducer {
    async publishOrderCreated(orderData, correlationId) {
        const job = createJob(job_types_1.OrderJobType.ORDER_CREATED, orderData, {
            correlationId,
            userId: orderData.userId,
            orderId: orderData.orderId,
        });
        return publishJob(job);
    }
    async publishOrderCompleted(orderId, userId, userEmail, correlationId) {
        const payload = { orderId, userId, userEmail };
        const job = createJob(job_types_1.OrderJobType.ORDER_COMPLETED, payload, {
            correlationId,
            userId,
            orderId,
        });
        return publishJob(job);
    }
    async publishOrderCancelled(orderId, userId, userEmail, correlationId) {
        const payload = { orderId, userId, userEmail };
        const job = createJob(job_types_1.OrderJobType.ORDER_CANCELLED, payload, {
            correlationId,
            userId,
            orderId,
        });
        return publishJob(job);
    }
}
exports.OrderProducer = OrderProducer;
exports.orderProducer = new OrderProducer();
