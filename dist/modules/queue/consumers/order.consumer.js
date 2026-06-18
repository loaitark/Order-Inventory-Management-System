"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.orderConsumer = void 0;
exports.startOrderConsumer = startOrderConsumer;
const logger_1 = require("../../../utils/logger");
const consumer_1 = require("../../../queue/consumer");
const queue_config_1 = require("../config/queue.config");
const email_producer_1 = require("../producers/email.producer");
const pdf_producer_1 = require("../producers/pdf.producer");
const job_service_1 = require("../services/job.service");
const job_types_1 = require("../types/job.types");
async function handleOrderCreated(job) {
    const { orderId, userId, userEmail, orderDetails, items, totalAmount } = job.payload;
    (0, logger_1.logDebug)('Processing ORDER_CREATED side effects', {
        jobId: job.id,
        orderId,
        correlationId: job.correlationId,
    });
    if (userEmail) {
        await email_producer_1.emailProducer.sendOrderConfirmation({
            orderId,
            userId,
            email: userEmail,
            orderDetails: orderDetails ?? { items, totalAmount },
        }, job.correlationId);
    }
    await pdf_producer_1.pdfProducer.generateInvoice({
        orderId,
        userId,
        orderDetails: orderDetails ?? { items, totalAmount },
    }, job.correlationId);
}
async function handleOrderCompleted(job) {
    const { orderId, userId, userEmail } = job.payload;
    (0, logger_1.logDebug)('Processing ORDER_COMPLETED side effects', {
        jobId: job.id,
        orderId,
        correlationId: job.correlationId,
    });
    if (userEmail) {
        await email_producer_1.emailProducer.sendOrderCompletion(orderId, userId, userEmail, job.correlationId);
    }
}
async function handleOrderCancelled(job) {
    const { orderId, userId, userEmail } = job.payload;
    (0, logger_1.logDebug)('Processing ORDER_CANCELLED side effects', {
        jobId: job.id,
        orderId,
        correlationId: job.correlationId,
    });
    if (userEmail) {
        await email_producer_1.emailProducer.sendOrderCancellation(orderId, userId, userEmail, job.correlationId);
    }
    (0, logger_1.logInfo)('Stock restoration handled during order status update transaction', { orderId });
}
async function routeOrderJob(job) {
    const startTime = Date.now();
    job_service_1.jobService.updateJobStatus(job.id, 'processing');
    try {
        switch (job.type) {
            case job_types_1.OrderJobType.ORDER_CREATED:
                await handleOrderCreated(job);
                break;
            case job_types_1.OrderJobType.ORDER_COMPLETED:
                await handleOrderCompleted(job);
                break;
            case job_types_1.OrderJobType.ORDER_CANCELLED:
                await handleOrderCancelled(job);
                break;
            default:
                throw new Error(`Unknown order job type: ${job.type}`);
        }
        const duration = Date.now() - startTime;
        job_service_1.jobService.updateJobStatus(job.id, 'completed');
        (0, logger_1.logInfo)('Job processed successfully', {
            jobId: job.id,
            jobType: job.type,
            orderId: job.orderId,
            userId: job.userId,
            retryCount: job.retryCount,
            duration,
        });
    }
    catch (error) {
        job_service_1.jobService.updateJobStatus(job.id, 'failed', {
            retryCount: job.retryCount,
            lastError: error instanceof Error ? error.message : String(error),
        });
        throw error;
    }
}
async function startOrderConsumer() {
    return (0, consumer_1.startConsumer)({
        queueName: queue_config_1.queueConfig.orderQueue.name,
        prefetchCount: queue_config_1.consumerSettings.prefetch,
        handler: async (payload) => {
            const job = payload;
            (0, logger_1.logInfo)('Job consumed', {
                jobId: job.id,
                jobType: job.type,
                orderId: job.orderId,
                queue: queue_config_1.queueConfig.orderQueue.name,
            });
            await routeOrderJob(job);
        },
    });
}
exports.orderConsumer = {
    start: startOrderConsumer,
    handleOrderCreated,
    handleOrderCompleted,
    handleOrderCancelled,
};
