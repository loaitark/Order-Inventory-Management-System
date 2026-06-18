import { queueNames, rabbitmqConfig } from '@config/index';

export const DEAD_LETTER_EXCHANGE = 'dead_letter_exchange';
export const RETRY_EXCHANGE = 'retry.exchange';

export interface QueueSettings {
  name: string;
  dlqName: string;
  durable: boolean;
  arguments: Record<string, string | number>;
}

export const queueConfig = {
  orderQueue: {
    name: queueNames.order,
    dlqName: queueNames.orderDlq,
    durable: true,
    arguments: {
      'x-dead-letter-exchange': DEAD_LETTER_EXCHANGE,
      'x-dead-letter-routing-key': queueNames.orderDlq,
      'x-message-ttl': 60_000,
      'x-max-length': 10_000,
    },
  },
  emailQueue: {
    name: queueNames.email,
    dlqName: queueNames.emailDlq,
    durable: true,
    arguments: {
      'x-dead-letter-exchange': DEAD_LETTER_EXCHANGE,
      'x-dead-letter-routing-key': queueNames.emailDlq,
      'x-message-ttl': 60_000,
      'x-max-length': 5_000,
    },
  },
  pdfQueue: {
    name: queueNames.pdf,
    dlqName: queueNames.pdfDlq,
    durable: true,
    arguments: {
      'x-dead-letter-exchange': DEAD_LETTER_EXCHANGE,
      'x-dead-letter-routing-key': queueNames.pdfDlq,
      'x-message-ttl': 60_000,
      'x-max-length': 5_000,
    },
  },
} as const satisfies Record<string, QueueSettings>;

export const dlqNames = [
  queueConfig.orderQueue.dlqName,
  queueConfig.emailQueue.dlqName,
  queueConfig.pdfQueue.dlqName,
] as const;

export const consumerSettings = {
  prefetch: 1,
  noAck: false,
  consumerTags: {
    order: 'order-consumer',
    email: 'email-consumer',
    pdf: 'pdf-consumer',
  },
} as const;

export const retryConfig = {
  maxRetries: rabbitmqConfig.maxRetries,
  baseDelayMs: rabbitmqConfig.retryDelayMs,
  backoffFactor: rabbitmqConfig.backoffFactor,
  maxDelayMs: rabbitmqConfig.maxRetryDelayMs,
} as const;

export function calculateBackoffDelay(retryCount: number): number {
  const delay = retryConfig.baseDelayMs * Math.pow(retryConfig.backoffFactor, retryCount);
  return Math.min(delay, retryConfig.maxDelayMs);
}

export const allWorkQueues = [
  queueConfig.orderQueue,
  queueConfig.emailQueue,
  queueConfig.pdfQueue,
] as const;
