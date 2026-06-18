"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.emailConsumer = void 0;
exports.startEmailConsumer = startEmailConsumer;
const logger_1 = require("../../../utils/logger");
const consumer_1 = require("../../../queue/consumer");
const queue_config_1 = require("../config/queue.config");
const job_service_1 = require("../services/job.service");
const email_handler_1 = require("../handlers/email.handler");
const job_types_1 = require("../types/job.types");
async function handleEmailConfirmation(job) {
    await (0, email_handler_1.sendOrderConfirmationEmail)(job.payload);
}
async function handleEmailCompletion(job) {
    await (0, email_handler_1.sendOrderCompletionEmail)(job.payload);
}
async function handleEmailCancellation(job) {
    await (0, email_handler_1.sendOrderCancellationEmail)(job.payload);
}
async function routeEmailJob(job) {
    const startTime = Date.now();
    job_service_1.jobService.updateJobStatus(job.id, 'processing');
    (0, logger_1.logDebug)('Job processing started', {
        jobId: job.id,
        jobType: job.type,
        orderId: job.orderId,
    });
    try {
        switch (job.type) {
            case job_types_1.EmailJobType.ORDER_CONFIRMATION:
                await handleEmailConfirmation(job);
                break;
            case job_types_1.EmailJobType.ORDER_COMPLETED:
                await handleEmailCompletion(job);
                break;
            case job_types_1.EmailJobType.ORDER_CANCELLED:
                await handleEmailCancellation(job);
                break;
            default:
                throw new Error(`Unknown email job type: ${job.type}`);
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
async function startEmailConsumer() {
    return (0, consumer_1.startConsumer)({
        queueName: queue_config_1.queueConfig.emailQueue.name,
        prefetchCount: queue_config_1.consumerSettings.prefetch,
        handler: async (payload) => {
            const job = payload;
            (0, logger_1.logInfo)('Job consumed', {
                jobId: job.id,
                jobType: job.type,
                orderId: job.orderId,
                queue: queue_config_1.queueConfig.emailQueue.name,
            });
            await routeEmailJob(job);
        },
    });
}
exports.emailConsumer = {
    start: startEmailConsumer,
    handleEmailConfirmation,
    handleEmailCompletion,
    handleEmailCancellation,
};
