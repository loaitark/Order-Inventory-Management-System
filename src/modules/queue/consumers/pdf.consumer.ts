import { logInfo, logDebug } from '@utils/logger';
import { startConsumer } from '@queue/consumer';
import { consumerSettings, queueConfig } from '../config/queue.config';
import { jobService } from '../services/job.service';
import { generateInvoicePdf, generateOrderSummaryPdf } from '../handlers/pdf.handler';
import {
  BaseJob,
  PdfJobType,
  PdfInvoicePayload,
  PdfSummaryPayload,
} from '../types/job.types';

async function handleInvoiceGeneration(job: BaseJob<PdfInvoicePayload>): Promise<void> {
  await generateInvoicePdf(job.payload);
}

async function handleOrderSummary(job: BaseJob<PdfSummaryPayload>): Promise<void> {
  await generateOrderSummaryPdf(job.payload);
}

async function routePdfJob(job: BaseJob): Promise<void> {
  const startTime = Date.now();

  jobService.updateJobStatus(job.id, 'processing');

  logDebug('Job processing started', {
    jobId: job.id,
    jobType: job.type,
    orderId: job.orderId,
  });

  try {
    switch (job.type) {
      case PdfJobType.INVOICE_GENERATION:
        await handleInvoiceGeneration(job as BaseJob<PdfInvoicePayload>);
        break;
      case PdfJobType.ORDER_SUMMARY:
        await handleOrderSummary(job as BaseJob<PdfSummaryPayload>);
        break;
      default:
        throw new Error(`Unknown PDF job type: ${job.type}`);
    }

    const duration = Date.now() - startTime;
    jobService.updateJobStatus(job.id, 'completed');

    logInfo('Job processed successfully', {
      jobId: job.id,
      jobType: job.type,
      orderId: job.orderId,
      userId: job.userId,
      retryCount: job.retryCount,
      duration,
    });
  } catch (error) {
    jobService.updateJobStatus(job.id, 'failed', {
      retryCount: job.retryCount,
      lastError: error instanceof Error ? error.message : String(error),
    });
    throw error;
  }
}

export async function startPdfConsumer(): Promise<string> {
  return startConsumer({
    queueName: queueConfig.pdfQueue.name,
    prefetchCount: consumerSettings.prefetch,
    handler: async (payload) => {
      const job = payload as BaseJob;
      logInfo('Job consumed', {
        jobId: job.id,
        jobType: job.type,
        orderId: job.orderId,
        queue: queueConfig.pdfQueue.name,
      });
      await routePdfJob(job);
    },
  });
}

export const pdfConsumer = {
  start: startPdfConsumer,
  handleInvoiceGeneration,
  handleOrderSummary,
};
