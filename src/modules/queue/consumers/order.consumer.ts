import { logInfo, logDebug, logError } from '@utils/logger';
import { startConsumer } from '@queue/consumer';
import { consumerSettings, queueConfig } from '../config/queue.config';
import { emailProducer } from '../producers/email.producer';
import { pdfProducer } from '../producers/pdf.producer';
import { jobService } from '../services/job.service';
import {
  BaseJob,
  OrderJobType,
  OrderCreatedPayload,
  OrderStatusPayload,
} from '../types/job.types';

async function handleOrderCreated(job: BaseJob<OrderCreatedPayload>): Promise<void> {
  const { orderId, userId, userEmail, orderDetails, items, totalAmount } = job.payload;

  logDebug('Processing ORDER_CREATED side effects', {
    jobId: job.id,
    orderId,
    correlationId: job.correlationId,
  });

  if (userEmail) {
    await emailProducer.sendOrderConfirmation(
      {
        orderId,
        userId,
        email: userEmail,
        orderDetails: orderDetails ?? { items, totalAmount },
      },
      job.correlationId,
    );
  }

  await pdfProducer.generateInvoice(
    {
      orderId,
      userId,
      orderDetails: orderDetails ?? { items, totalAmount },
    },
    job.correlationId,
  );
}

async function handleOrderCompleted(job: BaseJob<OrderStatusPayload>): Promise<void> {
  const { orderId, userId, userEmail } = job.payload;

  logDebug('Processing ORDER_COMPLETED side effects', {
    jobId: job.id,
    orderId,
    correlationId: job.correlationId,
  });

  if (userEmail) {
    await emailProducer.sendOrderCompletion(orderId, userId, userEmail, job.correlationId);
  }
}

async function handleOrderCancelled(job: BaseJob<OrderStatusPayload>): Promise<void> {
  const { orderId, userId, userEmail } = job.payload;

  logDebug('Processing ORDER_CANCELLED side effects', {
    jobId: job.id,
    orderId,
    correlationId: job.correlationId,
  });

  if (userEmail) {
    await emailProducer.sendOrderCancellation(orderId, userId, userEmail, job.correlationId);
  }

  logInfo('Stock restoration handled during order status update transaction', { orderId });
}

async function routeOrderJob(job: BaseJob): Promise<void> {
  const startTime = Date.now();

  jobService.updateJobStatus(job.id, 'processing');

  try {
    switch (job.type) {
      case OrderJobType.ORDER_CREATED:
        await handleOrderCreated(job as BaseJob<OrderCreatedPayload>);
        break;
      case OrderJobType.ORDER_COMPLETED:
        await handleOrderCompleted(job as BaseJob<OrderStatusPayload>);
        break;
      case OrderJobType.ORDER_CANCELLED:
        await handleOrderCancelled(job as BaseJob<OrderStatusPayload>);
        break;
      default:
        throw new Error(`Unknown order job type: ${job.type}`);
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

export async function startOrderConsumer(): Promise<string> {
  return startConsumer({
    queueName: queueConfig.orderQueue.name,
    prefetchCount: consumerSettings.prefetch,
    handler: async (payload) => {
      const job = payload as BaseJob;
      logInfo('Job consumed', {
        jobId: job.id,
        jobType: job.type,
        orderId: job.orderId,
        queue: queueConfig.orderQueue.name,
      });
      await routeOrderJob(job);
    },
  });
}

export const orderConsumer = {
  start: startOrderConsumer,
  handleOrderCreated,
  handleOrderCompleted,
  handleOrderCancelled,
};
