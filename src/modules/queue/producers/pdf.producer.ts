import { v4 as uuidv4 } from 'uuid';
import { publishMessage } from '@queue/producer';
import { logInfo } from '@utils/logger';
import { queueConfig } from '../config/queue.config';
import { jobService } from '../services/job.service';
import {
  BaseJob,
  PdfJobType,
  PdfInvoicePayload,
  PdfSummaryPayload,
  JobType,
} from '../types/job.types';

function createJob<T>(
  type: JobType,
  payload: T,
  options: { correlationId?: string; userId: string; orderId: string; retryCount?: number },
): BaseJob<T> {
  return {
    id: uuidv4(),
    type,
    payload,
    timestamp: new Date().toISOString(),
    retryCount: options.retryCount ?? 0,
    correlationId: options.correlationId ?? uuidv4(),
    userId: options.userId,
    orderId: options.orderId,
  };
}

async function publishPdfJob<T>(job: BaseJob<T>): Promise<string> {
  await publishMessage(queueConfig.pdfQueue.name, job, {
    correlationId: job.correlationId,
    messageId: job.id,
    retryCount: job.retryCount,
  });

  jobService.trackJob(job, queueConfig.pdfQueue.name);

  logInfo('Job published', {
    jobId: job.id,
    jobType: job.type,
    orderId: job.orderId,
    userId: job.userId,
    retryCount: job.retryCount,
    queue: queueConfig.pdfQueue.name,
  });

  return job.id;
}

export class PdfProducer {
  async generateInvoice(
    orderData: PdfInvoicePayload,
    correlationId?: string,
  ): Promise<string> {
    const job = createJob(PdfJobType.INVOICE_GENERATION, orderData, {
      correlationId,
      userId: orderData.userId,
      orderId: orderData.orderId,
    });
    return publishPdfJob(job);
  }

  async generateOrderSummary(
    orderId: string,
    userId: string,
    correlationId?: string,
  ): Promise<string> {
    const payload: PdfSummaryPayload = { orderId, userId };
    const job = createJob(PdfJobType.ORDER_SUMMARY, payload, {
      correlationId,
      userId,
      orderId,
    });
    return publishPdfJob(job);
  }
}

export const pdfProducer = new PdfProducer();
