import { v4 as uuidv4 } from 'uuid';
import { publishMessage } from '@queue/producer';
import { logInfo } from '@utils/logger';
import { queueConfig } from '../config/queue.config';
import { jobService } from '../services/job.service';
import {
  BaseJob,
  OrderJobType,
  OrderCreatedPayload,
  OrderStatusPayload,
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

async function publishJob<T>(job: BaseJob<T>): Promise<string> {
  await publishMessage(queueConfig.orderQueue.name, job, {
    correlationId: job.correlationId,
    messageId: job.id,
    retryCount: job.retryCount,
  });

  jobService.trackJob(job, queueConfig.orderQueue.name);

  logInfo('Job published', {
    jobId: job.id,
    jobType: job.type,
    orderId: job.orderId,
    userId: job.userId,
    retryCount: job.retryCount,
    queue: queueConfig.orderQueue.name,
  });

  return job.id;
}

export class OrderProducer {
  async publishOrderCreated(
    orderData: OrderCreatedPayload,
    correlationId?: string,
  ): Promise<string> {
    const job = createJob(OrderJobType.ORDER_CREATED, orderData, {
      correlationId,
      userId: orderData.userId,
      orderId: orderData.orderId,
    });
    return publishJob(job);
  }

  async publishOrderCompleted(
    orderId: string,
    userId: string,
    userEmail?: string,
    correlationId?: string,
  ): Promise<string> {
    const payload: OrderStatusPayload = { orderId, userId, userEmail };
    const job = createJob(OrderJobType.ORDER_COMPLETED, payload, {
      correlationId,
      userId,
      orderId,
    });
    return publishJob(job);
  }

  async publishOrderCancelled(
    orderId: string,
    userId: string,
    userEmail?: string,
    correlationId?: string,
  ): Promise<string> {
    const payload: OrderStatusPayload = { orderId, userId, userEmail };
    const job = createJob(OrderJobType.ORDER_CANCELLED, payload, {
      correlationId,
      userId,
      orderId,
    });
    return publishJob(job);
  }
}

export const orderProducer = new OrderProducer();
