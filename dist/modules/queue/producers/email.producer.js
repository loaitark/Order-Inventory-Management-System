"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.emailProducer = exports.EmailProducer = void 0;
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
async function publishEmailJob(job) {
    await (0, producer_1.publishMessage)(queue_config_1.queueConfig.emailQueue.name, job, {
        correlationId: job.correlationId,
        messageId: job.id,
        retryCount: job.retryCount,
    });
    job_service_1.jobService.trackJob(job, queue_config_1.queueConfig.emailQueue.name);
    (0, logger_1.logInfo)('Job published', {
        jobId: job.id,
        jobType: job.type,
        orderId: job.orderId,
        userId: job.userId,
        retryCount: job.retryCount,
        queue: queue_config_1.queueConfig.emailQueue.name,
    });
    return job.id;
}
class EmailProducer {
    async sendOrderConfirmation(orderData, correlationId) {
        const job = createJob(job_types_1.EmailJobType.ORDER_CONFIRMATION, orderData, {
            correlationId,
            userId: orderData.userId,
            orderId: orderData.orderId,
        });
        return publishEmailJob(job);
    }
    async sendOrderCompletion(orderId, userId, email, correlationId) {
        const payload = { orderId, userId, email };
        const job = createJob(job_types_1.EmailJobType.ORDER_COMPLETED, payload, {
            correlationId,
            userId,
            orderId,
        });
        return publishEmailJob(job);
    }
    async sendOrderCancellation(orderId, userId, email, correlationId) {
        const payload = { orderId, userId, email };
        const job = createJob(job_types_1.EmailJobType.ORDER_CANCELLED, payload, {
            correlationId,
            userId,
            orderId,
        });
        return publishEmailJob(job);
    }
}
exports.EmailProducer = EmailProducer;
exports.emailProducer = new EmailProducer();
