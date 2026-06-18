"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.pdfConsumer = void 0;
exports.startPdfConsumer = startPdfConsumer;
const logger_1 = require("../../../utils/logger");
const consumer_1 = require("../../../queue/consumer");
const queue_config_1 = require("../config/queue.config");
const job_service_1 = require("../services/job.service");
const pdf_handler_1 = require("../handlers/pdf.handler");
const job_types_1 = require("../types/job.types");
async function handleInvoiceGeneration(job) {
    await (0, pdf_handler_1.generateInvoicePdf)(job.payload);
}
async function handleOrderSummary(job) {
    await (0, pdf_handler_1.generateOrderSummaryPdf)(job.payload);
}
async function routePdfJob(job) {
    const startTime = Date.now();
    job_service_1.jobService.updateJobStatus(job.id, 'processing');
    (0, logger_1.logDebug)('Job processing started', {
        jobId: job.id,
        jobType: job.type,
        orderId: job.orderId,
    });
    try {
        switch (job.type) {
            case job_types_1.PdfJobType.INVOICE_GENERATION:
                await handleInvoiceGeneration(job);
                break;
            case job_types_1.PdfJobType.ORDER_SUMMARY:
                await handleOrderSummary(job);
                break;
            default:
                throw new Error(`Unknown PDF job type: ${job.type}`);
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
async function startPdfConsumer() {
    return (0, consumer_1.startConsumer)({
        queueName: queue_config_1.queueConfig.pdfQueue.name,
        prefetchCount: queue_config_1.consumerSettings.prefetch,
        handler: async (payload) => {
            const job = payload;
            (0, logger_1.logInfo)('Job consumed', {
                jobId: job.id,
                jobType: job.type,
                orderId: job.orderId,
                queue: queue_config_1.queueConfig.pdfQueue.name,
            });
            await routePdfJob(job);
        },
    });
}
exports.pdfConsumer = {
    start: startPdfConsumer,
    handleInvoiceGeneration,
    handleOrderSummary,
};
