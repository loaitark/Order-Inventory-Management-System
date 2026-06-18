import { logInfo, logDebug } from '@utils/logger';
import { startConsumer } from '@queue/consumer';
import { consumerSettings, queueConfig } from '../config/queue.config';
import { jobService } from '../services/job.service';
import {
  sendOrderConfirmationEmail,
  sendOrderCompletionEmail,
  sendOrderCancellationEmail,
} from '../handlers/email.handler';
import {
  BaseJob,
  EmailJobType,
  EmailConfirmationPayload,
  EmailStatusPayload,
} from '../types/job.types';

async function handleEmailConfirmation(job: BaseJob<EmailConfirmationPayload>): Promise<void> {
  await sendOrderConfirmationEmail(job.payload);
}

async function handleEmailCompletion(job: BaseJob<EmailStatusPayload>): Promise<void> {
  await sendOrderCompletionEmail(job.payload);
}

async function handleEmailCancellation(job: BaseJob<EmailStatusPayload>): Promise<void> {
  await sendOrderCancellationEmail(job.payload);
}

async function routeEmailJob(job: BaseJob): Promise<void> {
  const startTime = Date.now();

  jobService.updateJobStatus(job.id, 'processing');

  logDebug('Job processing started', {
    jobId: job.id,
    jobType: job.type,
    orderId: job.orderId,
  });

  try {
    switch (job.type) {
      case EmailJobType.ORDER_CONFIRMATION:
        await handleEmailConfirmation(job as BaseJob<EmailConfirmationPayload>);
        break;
      case EmailJobType.ORDER_COMPLETED:
        await handleEmailCompletion(job as BaseJob<EmailStatusPayload>);
        break;
      case EmailJobType.ORDER_CANCELLED:
        await handleEmailCancellation(job as BaseJob<EmailStatusPayload>);
        break;
      default:
        throw new Error(`Unknown email job type: ${job.type}`);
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

export async function startEmailConsumer(): Promise<string> {
  return startConsumer({
    queueName: queueConfig.emailQueue.name,
    prefetchCount: consumerSettings.prefetch,
    handler: async (payload) => {
      const job = payload as BaseJob;
      logInfo('Job consumed', {
        jobId: job.id,
        jobType: job.type,
        orderId: job.orderId,
        queue: queueConfig.emailQueue.name,
      });
      await routeEmailJob(job);
    },
  });
}

export const emailConsumer = {
  start: startEmailConsumer,
  handleEmailConfirmation,
  handleEmailCompletion,
  handleEmailCancellation,
};
