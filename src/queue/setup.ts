import { Channel } from 'amqplib';
import { queueNames } from '@config/index';
import { logInfo, logDebug } from '@utils/logger';
import { getRabbitMQChannel } from '@queue/connection';
import { assertWorkQueue } from '@queue/queue-assert';
import {
  DEAD_LETTER_EXCHANGE,
  RETRY_EXCHANGE,
  allWorkQueues,
  dlqNames,
} from '@modules/queue/config/queue.config';

export interface QueueDefinition {
  name: string;
  durable?: boolean;
  deadLetterExchange?: string;
  deadLetterRoutingKey?: string;
  messageTtl?: number;
  maxLength?: number;
}

const LEGACY_QUEUES: QueueDefinition[] = [
  {
    name: queueNames.inventoryUpdate,
    durable: true,
    deadLetterExchange: DEAD_LETTER_EXCHANGE,
    deadLetterRoutingKey: queueNames.deadLetter,
  },
  {
    name: queueNames.notification,
    durable: true,
    deadLetterExchange: DEAD_LETTER_EXCHANGE,
    deadLetterRoutingKey: queueNames.deadLetter,
  },
];

async function setupDeadLetterInfrastructure(channel: Channel): Promise<void> {
  await channel.assertExchange(DEAD_LETTER_EXCHANGE, 'direct', { durable: true });

  for (const dlq of dlqNames) {
    await channel.assertQueue(dlq, {
      durable: true,
      arguments: {
        'x-message-ttl': 7 * 24 * 60 * 60 * 1000,
      },
    });
    await channel.bindQueue(dlq, DEAD_LETTER_EXCHANGE, dlq);
    logDebug('DLQ configured', { queue: dlq });
  }

  await channel.assertQueue(queueNames.deadLetter, {
    durable: true,
    arguments: {
      'x-message-ttl': 7 * 24 * 60 * 60 * 1000,
    },
  });
  await channel.bindQueue(queueNames.deadLetter, DEAD_LETTER_EXCHANGE, queueNames.deadLetter);

  logDebug('Dead letter exchange configured', { exchange: DEAD_LETTER_EXCHANGE });
}

async function setupRetryExchange(channel: Channel): Promise<void> {
  await channel.assertExchange(RETRY_EXCHANGE, 'direct', { durable: true });
  logDebug('Retry exchange configured', { exchange: RETRY_EXCHANGE });
}

async function setupRetryQueue(channel: Channel, workQueueName: string, delayMs: number): Promise<void> {
  const retryQueueName = `${workQueueName}.retry`;

  await channel.assertQueue(retryQueueName, {
    durable: true,
    arguments: {
      'x-dead-letter-exchange': '',
      'x-dead-letter-routing-key': workQueueName,
      'x-message-ttl': delayMs,
    },
  });

  await channel.bindQueue(retryQueueName, RETRY_EXCHANGE, retryQueueName);

  logDebug('Retry queue configured', { queue: retryQueueName, delayMs });
}

export async function setupQueues(): Promise<void> {
  let channel = await getRabbitMQChannel();

  await setupDeadLetterInfrastructure(channel);
  await setupRetryExchange(channel);

  const workQueues: QueueDefinition[] = [
    ...allWorkQueues.map((q) => ({
      name: q.name,
      durable: q.durable,
      deadLetterExchange: DEAD_LETTER_EXCHANGE,
      deadLetterRoutingKey: q.dlqName,
      messageTtl: q.arguments['x-message-ttl'] as number,
      maxLength: q.arguments['x-max-length'] as number,
    })),
    ...LEGACY_QUEUES,
  ];

  for (const queueDef of workQueues) {
    channel = await assertWorkQueue(channel, queueDef);
    await setupRetryQueue(channel, queueDef.name, 5000);
  }

  logInfo('All RabbitMQ queues configured successfully', {
    queues: workQueues.map((q) => q.name),
    dlqs: [...dlqNames],
    deadLetterExchange: DEAD_LETTER_EXCHANGE,
  });
}

export { DEAD_LETTER_EXCHANGE, RETRY_EXCHANGE };
