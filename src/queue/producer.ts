import { v4 as uuidv4 } from 'uuid';
import { Options } from 'amqplib';
import { rabbitmqConfig, queueNames } from '@config/index';
import { logInfo, logError, logDebug } from '@utils/logger';
import { QueueError } from '@utils/errors';
import { getRabbitMQChannel } from '@queue/connection';
import { RETRY_EXCHANGE } from '@queue/setup';

export interface MessageMetadata {
  correlationId?: string;
  messageId?: string;
  timestamp?: number;
  retryCount?: number;
  headers?: Record<string, unknown>;
}

export interface QueueMessage<T = unknown> {
  payload: T;
  metadata: MessageMetadata;
}

const DEFAULT_PUBLISH_OPTIONS: Options.Publish = {
  persistent: true,
  contentType: 'application/json',
};

function serializeMessage<T>(payload: T, metadata: MessageMetadata = {}): Buffer {
  const message: QueueMessage<T> = {
    payload,
    metadata: {
      correlationId: metadata.correlationId ?? uuidv4(),
      messageId: metadata.messageId ?? uuidv4(),
      timestamp: metadata.timestamp ?? Date.now(),
      retryCount: metadata.retryCount ?? 0,
      headers: metadata.headers,
    },
  };

  return Buffer.from(JSON.stringify(message));
}


export async function publishMessage<T>(
  queueName: string,
  payload: T,
  metadata: MessageMetadata = {},
): Promise<string> {
  const correlationId = metadata.correlationId ?? uuidv4();
  const messageId = metadata.messageId ?? uuidv4();

  let attempt = 0;
  const maxAttempts = 3;

  while (attempt < maxAttempts) {
    try {
      const channel = await getRabbitMQChannel();
      const content = serializeMessage(payload, {
        ...metadata,
        correlationId,
        messageId,
      });

      const published = channel.sendToQueue(queueName, content, {
        ...DEFAULT_PUBLISH_OPTIONS,
        correlationId,
        messageId,
        headers: {
          'x-retry-count': metadata.retryCount ?? 0,
          ...metadata.headers,
        },
      });

      if (!published) {
        throw new QueueError('Channel write buffer full');
      }

      logInfo('Message published to queue', {
        correlationId,
        messageId,
        queue: queueName,
      });

      return correlationId;
    } catch (error) {
      attempt++;
      logError(`Failed to publish message (attempt ${attempt}/${maxAttempts})`, error, {
        correlationId,
        queue: queueName,
      });

      if (attempt >= maxAttempts) {
        throw new QueueError(`Failed to publish message to ${queueName} after ${maxAttempts} attempts`, error);
      }

      await sleep(rabbitmqConfig.retryDelayMs * Math.pow(2, attempt - 1));
    }
  }

  throw new QueueError(`Failed to publish message to ${queueName}`);
}


export async function publishToRetryQueue(
  queueName: string,
  content: Buffer,
  retryCount: number,
  correlationId: string,
): Promise<void> {
  const channel = await getRabbitMQChannel();
  const retryQueueName = `${queueName}.retry`;
  const delay = rabbitmqConfig.retryDelayMs * Math.pow(2, retryCount);

  logDebug('Publishing message to retry queue', {
    correlationId,
    queue: retryQueueName,
    retryCount,
    delayMs: delay,
  });

  const published = channel.publish(RETRY_EXCHANGE, retryQueueName, content, {
    ...DEFAULT_PUBLISH_OPTIONS,
    correlationId,
    headers: {
      'x-retry-count': retryCount,
      'x-original-queue': queueName,
    },
  });

  if (!published) {
    throw new QueueError('Failed to publish message to retry queue');
  }
}

/**
 * Publish a message directly to the dead letter queue for manual inspection.
 */
export async function publishToDeadLetter(
  content: Buffer,
  correlationId: string,
  reason: string,
): Promise<void> {
  const channel = await getRabbitMQChannel();

  channel.publish('', queueNames.deadLetter, content, {
    ...DEFAULT_PUBLISH_OPTIONS,
    correlationId,
    headers: {
      'x-death-reason': reason,
    },
  });

  logInfo('Message moved to dead letter queue', { correlationId, reason });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export const messageProducer = {
  publish: publishMessage,
  publishToRetry: publishToRetryQueue,
  publishToDeadLetter,
};
