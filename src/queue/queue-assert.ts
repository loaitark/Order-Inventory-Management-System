import { Channel } from 'amqplib';
import { logWarn, logDebug } from '@utils/logger';
import { rabbitMQConnection } from '@queue/connection';
import type { QueueDefinition } from './setup';

function isPreconditionFailed(error: unknown): boolean {
  return (
    error instanceof Error &&
    (error.message.includes('PRECONDITION_FAILED') || error.message.includes('406'))
  );
}

export async function assertWorkQueue(channel: Channel, definition: QueueDefinition): Promise<Channel> {
  const args: Record<string, string | number> = {};

  if (definition.deadLetterExchange) {
    args['x-dead-letter-exchange'] = definition.deadLetterExchange;
  }
  if (definition.deadLetterRoutingKey) {
    args['x-dead-letter-routing-key'] = definition.deadLetterRoutingKey;
  }
  if (definition.messageTtl) {
    args['x-message-ttl'] = definition.messageTtl;
  }
  if (definition.maxLength) {
    args['x-max-length'] = definition.maxLength;
  }

  const options = {
    durable: definition.durable ?? true,
    arguments: Object.keys(args).length > 0 ? args : undefined,
  };

  try {
    await channel.assertQueue(definition.name, options);
    logDebug('Work queue configured', { queue: definition.name });
    return channel;
  } catch (error) {
    if (!isPreconditionFailed(error)) {
      throw error;
    }

    logWarn('Queue exists with different arguments, recreating', { queue: definition.name });

    const freshChannel = await rabbitMQConnection.recreateChannel();
    try {
      await freshChannel.deleteQueue(definition.name);
    } catch (deleteError) {
      logWarn('Could not delete queue before recreate', {
        queue: definition.name,
        error: deleteError instanceof Error ? deleteError.message : deleteError,
      });
    }

    await freshChannel.assertQueue(definition.name, options);
    logDebug('Work queue reconfigured', { queue: definition.name });
    return freshChannel;
  }
}
