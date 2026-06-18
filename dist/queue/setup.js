"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RETRY_EXCHANGE = exports.DEAD_LETTER_EXCHANGE = void 0;
exports.setupQueues = setupQueues;
const index_1 = require("../config/index");
const logger_1 = require("../utils/logger");
const connection_1 = require("./connection");
const queue_assert_1 = require("./queue-assert");
const queue_config_1 = require("../modules/queue/config/queue.config");
Object.defineProperty(exports, "DEAD_LETTER_EXCHANGE", { enumerable: true, get: function () { return queue_config_1.DEAD_LETTER_EXCHANGE; } });
Object.defineProperty(exports, "RETRY_EXCHANGE", { enumerable: true, get: function () { return queue_config_1.RETRY_EXCHANGE; } });
const LEGACY_QUEUES = [
    {
        name: index_1.queueNames.inventoryUpdate,
        durable: true,
        deadLetterExchange: queue_config_1.DEAD_LETTER_EXCHANGE,
        deadLetterRoutingKey: index_1.queueNames.deadLetter,
    },
    {
        name: index_1.queueNames.notification,
        durable: true,
        deadLetterExchange: queue_config_1.DEAD_LETTER_EXCHANGE,
        deadLetterRoutingKey: index_1.queueNames.deadLetter,
    },
];
async function setupDeadLetterInfrastructure(channel) {
    await channel.assertExchange(queue_config_1.DEAD_LETTER_EXCHANGE, 'direct', { durable: true });
    for (const dlq of queue_config_1.dlqNames) {
        await channel.assertQueue(dlq, {
            durable: true,
            arguments: {
                'x-message-ttl': 7 * 24 * 60 * 60 * 1000,
            },
        });
        await channel.bindQueue(dlq, queue_config_1.DEAD_LETTER_EXCHANGE, dlq);
        (0, logger_1.logDebug)('DLQ configured', { queue: dlq });
    }
    await channel.assertQueue(index_1.queueNames.deadLetter, {
        durable: true,
        arguments: {
            'x-message-ttl': 7 * 24 * 60 * 60 * 1000,
        },
    });
    await channel.bindQueue(index_1.queueNames.deadLetter, queue_config_1.DEAD_LETTER_EXCHANGE, index_1.queueNames.deadLetter);
    (0, logger_1.logDebug)('Dead letter exchange configured', { exchange: queue_config_1.DEAD_LETTER_EXCHANGE });
}
async function setupRetryExchange(channel) {
    await channel.assertExchange(queue_config_1.RETRY_EXCHANGE, 'direct', { durable: true });
    (0, logger_1.logDebug)('Retry exchange configured', { exchange: queue_config_1.RETRY_EXCHANGE });
}
async function setupRetryQueue(channel, workQueueName, delayMs) {
    const retryQueueName = `${workQueueName}.retry`;
    await channel.assertQueue(retryQueueName, {
        durable: true,
        arguments: {
            'x-dead-letter-exchange': '',
            'x-dead-letter-routing-key': workQueueName,
            'x-message-ttl': delayMs,
        },
    });
    await channel.bindQueue(retryQueueName, queue_config_1.RETRY_EXCHANGE, retryQueueName);
    (0, logger_1.logDebug)('Retry queue configured', { queue: retryQueueName, delayMs });
}
async function setupQueues() {
    let channel = await (0, connection_1.getRabbitMQChannel)();
    await setupDeadLetterInfrastructure(channel);
    await setupRetryExchange(channel);
    const workQueues = [
        ...queue_config_1.allWorkQueues.map((q) => ({
            name: q.name,
            durable: q.durable,
            deadLetterExchange: queue_config_1.DEAD_LETTER_EXCHANGE,
            deadLetterRoutingKey: q.dlqName,
            messageTtl: q.arguments['x-message-ttl'],
            maxLength: q.arguments['x-max-length'],
        })),
        ...LEGACY_QUEUES,
    ];
    for (const queueDef of workQueues) {
        channel = await (0, queue_assert_1.assertWorkQueue)(channel, queueDef);
        await setupRetryQueue(channel, queueDef.name, 5000);
    }
    (0, logger_1.logInfo)('All RabbitMQ queues configured successfully', {
        queues: workQueues.map((q) => q.name),
        dlqs: [...queue_config_1.dlqNames],
        deadLetterExchange: queue_config_1.DEAD_LETTER_EXCHANGE,
    });
}
