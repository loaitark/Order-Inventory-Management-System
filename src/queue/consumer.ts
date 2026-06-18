import { ConsumeMessage } from 'amqplib';
import { rabbitmqConfig } from '@config/index';
import { logInfo, logError, logWarn, logDebug } from '@utils/logger';
import { QueueError } from '@utils/errors';
import { getRabbitMQChannel } from '@queue/connection';
import { calculateBackoffDelay, allWorkQueues } from '@modules/queue/config/queue.config';
import { jobService } from '@modules/queue/services/job.service';
import type { QueueMessage } from '@queue/producer';

export type MessageHandler<T = unknown> = (
  payload: T,
  metadata: QueueMessage<T>['metadata'],
) => Promise<void>;

export interface ConsumerOptions {
  queueName: string;
  handler: MessageHandler;
  prefetchCount?: number;
}

interface ActiveConsumer {
  queueName: string;
  consumerTag: string;
}

const activeConsumers: ActiveConsumer[] = [];

function parseMessage<T>(content: Buffer): QueueMessage<T> {
  try {
    const parsed = JSON.parse(content.toString()) as QueueMessage<T>;
    return parsed;
  } catch (error) {
    throw new QueueError('Failed to parse message content', error);
  }
}

function getRetryCount(msg: ConsumeMessage, message?: QueueMessage): number {
  const headerCount = msg.properties.headers?.['x-retry-count'];
  if (typeof headerCount === 'number') return headerCount;
  if (typeof headerCount === 'string') return parseInt(headerCount, 10) || 0;
  return message?.metadata.retryCount ?? 0;
}

function getDlqName(queueName: string): string {
  const workQueue = allWorkQueues.find((q) => q.name === queueName);
  return workQueue?.dlqName ?? `${queueName}.dlq`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function updateRetryCount(content: Buffer, retryCount: number): Buffer {
  const parsed = JSON.parse(content.toString()) as QueueMessage & { payload?: { retryCount?: number } };
  parsed.metadata.retryCount = retryCount;
  if (parsed.payload && typeof parsed.payload === 'object' && 'retryCount' in parsed.payload) {
    parsed.payload.retryCount = retryCount;
  }
  return Buffer.from(JSON.stringify(parsed));
}

async function republishWithBackoff(
  queueName: string,
  content: Buffer,
  retryCount: number,
  correlationId: string,
  failureReason: string,
): Promise<void> {
  const channel = await getRabbitMQChannel();
  const delay = calculateBackoffDelay(retryCount - 1);

  logWarn('Scheduling message retry with exponential backoff', {
    correlationId,
    queue: queueName,
    retryCount,
    delayMs: delay,
    maxRetries: rabbitmqConfig.maxRetries,
    failureReason,
  });

  await sleep(delay);

  const updatedContent = updateRetryCount(content, retryCount);
  const published = channel.sendToQueue(queueName, updatedContent, {
    persistent: true,
    contentType: 'application/json',
    correlationId,
    headers: {
      'x-retry-count': retryCount,
      'x-original-queue': queueName,
      'x-failure-reason': failureReason,
    },
  });

  if (!published) {
    throw new QueueError('Failed to republish message after backoff delay');
  }
}

async function moveToDlq(
  msg: ConsumeMessage,
  queueName: string,
  correlationId: string,
  failureReason: string,
): Promise<void> {
  const channel = await getRabbitMQChannel();
  const dlqName = getDlqName(queueName);

  try {
    const parsed = JSON.parse(msg.content.toString()) as QueueMessage & {
      payload?: { id?: string; retryCount?: number };
    };
    const jobId = parsed.payload?.id;
    if (jobId) {
      jobService.updateJobStatus(jobId, 'dead_letter', {
        retryCount: parsed.payload?.retryCount ?? getRetryCount(msg),
        lastError: failureReason,
      });
    }
  } catch {
    // Non-job messages may not have a job id
  }

  channel.publish('', dlqName, msg.content, {
    persistent: true,
    contentType: 'application/json',
    correlationId,
    headers: {
      'x-death-reason': failureReason,
      'x-failure-reason': failureReason,
      'x-original-queue': queueName,
      'x-retry-count': getRetryCount(msg),
    },
  });

  logError('Job moved to DLQ', undefined, {
    correlationId,
    queue: queueName,
    dlq: dlqName,
    failureReason,
  });
}

async function processMessage(msg: ConsumeMessage, options: ConsumerOptions): Promise<void> {
  const channel = await getRabbitMQChannel();
  const { queueName, handler } = options;

  let correlationId = msg.properties.correlationId ?? 'unknown';
  let retryCount = getRetryCount(msg);
  const startTime = Date.now();

  try {
    const message = parseMessage(msg.content);
    correlationId = message.metadata.correlationId ?? correlationId;
    retryCount = getRetryCount(msg, message);

    logDebug('Job processing started', {
      correlationId,
      queue: queueName,
      retryCount,
      messageId: message.metadata.messageId,
    });

    await handler(message.payload, message.metadata);

    channel.ack(msg);

    logInfo('Message processed successfully', {
      correlationId,
      queue: queueName,
      duration: Date.now() - startTime,
      retryCount,
    });
  } catch (error) {
    const failureReason = error instanceof Error ? error.message : String(error);

    logError('Job processing failed', error, {
      correlationId,
      queue: queueName,
      retryCount,
      duration: Date.now() - startTime,
    });

    if (retryCount < rabbitmqConfig.maxRetries) {
      const nextRetryCount = retryCount + 1;

      channel.ack(msg);

      try {
        await republishWithBackoff(
          queueName,
          msg.content,
          nextRetryCount,
          correlationId,
          failureReason,
        );
      } catch (retryError) {
        logError('Failed to schedule message retry', retryError, { correlationId });
        await moveToDlq(msg, queueName, correlationId, failureReason);
      }
    } else {
      channel.ack(msg);
      await moveToDlq(msg, queueName, correlationId, failureReason);
    }
  }
}

export async function startConsumer(options: ConsumerOptions): Promise<string> {
  const channel = await getRabbitMQChannel();
  const prefetch = options.prefetchCount ?? rabbitmqConfig.prefetchCount;

  await channel.prefetch(prefetch);

  const { consumerTag } = await channel.consume(
    options.queueName,
    (msg) => {
      if (!msg) {
        logWarn('Received null message, consumer may have been cancelled', {
          queue: options.queueName,
        });
        return;
      }

      void processMessage(msg, options);
    },
    { noAck: false },
  );

  activeConsumers.push({ queueName: options.queueName, consumerTag });

  logInfo('Consumer started', {
    queue: options.queueName,
    consumerTag,
    prefetch,
  });

  return consumerTag;
}

export async function stopConsumer(consumerTag: string): Promise<void> {
  const channel = await getRabbitMQChannel();
  await channel.cancel(consumerTag);

  const index = activeConsumers.findIndex((c) => c.consumerTag === consumerTag);
  if (index !== -1) {
    activeConsumers.splice(index, 1);
  }

  logInfo('Consumer stopped', { consumerTag });
}

export async function stopAllConsumers(): Promise<void> {
  const channel = await getRabbitMQChannel();

  for (const consumer of [...activeConsumers]) {
    try {
      await channel.cancel(consumer.consumerTag);
      logInfo('Consumer stopped during shutdown', {
        queue: consumer.queueName,
        consumerTag: consumer.consumerTag,
      });
    } catch (error) {
      logError('Error stopping consumer', error, {
        consumerTag: consumer.consumerTag,
      });
    }
  }

  activeConsumers.length = 0;
}

export async function registerInfrastructureConsumers(): Promise<void> {
  logInfo('Infrastructure consumers skipped — handled by queue module');
}

export const messageConsumer = {
  start: startConsumer,
  stop: stopConsumer,
  stopAll: stopAllConsumers,
  registerInfrastructure: registerInfrastructureConsumers,
};
