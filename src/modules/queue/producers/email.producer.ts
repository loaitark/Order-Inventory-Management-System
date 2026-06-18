import { v4 as uuidv4 } from 'uuid';
import { publishMessage } from '@queue/producer';
import { logInfo } from '@utils/logger';
import { queueConfig } from '../config/queue.config';
import { jobService } from '../services/job.service';
import {
  BaseJob,
  EmailJobType,
  EmailConfirmationPayload,
  EmailStatusPayload,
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

async function publishEmailJob<T>(job: BaseJob<T>): Promise<string> {
  await publishMessage(queueConfig.emailQueue.name, job, {
    correlationId: job.correlationId,
    messageId: job.id,
    retryCount: job.retryCount,
  });

  jobService.trackJob(job, queueConfig.emailQueue.name);

  logInfo('Job published', {
    jobId: job.id,
    jobType: job.type,
    orderId: job.orderId,
    userId: job.userId,
    retryCount: job.retryCount,
    queue: queueConfig.emailQueue.name,
  });

  return job.id;
}

export class EmailProducer {
  async sendOrderConfirmation(
    orderData: EmailConfirmationPayload,
    correlationId?: string,
  ): Promise<string> {
    const job = createJob(EmailJobType.ORDER_CONFIRMATION, orderData, {
      correlationId,
      userId: orderData.userId,
      orderId: orderData.orderId,
    });
    return publishEmailJob(job);
  }

  async sendOrderCompletion(
    orderId: string,
    userId: string,
    email: string,
    correlationId?: string,
  ): Promise<string> {
    const payload: EmailStatusPayload = { orderId, userId, email };
    const job = createJob(EmailJobType.ORDER_COMPLETED, payload, {
      correlationId,
      userId,
      orderId,
    });
    return publishEmailJob(job);
  }

  async sendOrderCancellation(
    orderId: string,
    userId: string,
    email: string,
    correlationId?: string,
  ): Promise<string> {
    const payload: EmailStatusPayload = { orderId, userId, email };
    const job = createJob(EmailJobType.ORDER_CANCELLED, payload, {
      correlationId,
      userId,
      orderId,
    });
    return publishEmailJob(job);
  }
}

export const emailProducer = new EmailProducer();
