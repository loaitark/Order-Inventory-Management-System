"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.messageProducer = void 0;
exports.publishMessage = publishMessage;
exports.publishToRetryQueue = publishToRetryQueue;
exports.publishToDeadLetter = publishToDeadLetter;
const uuid_1 = require("uuid");
const index_1 = require("../config/index");
const logger_1 = require("../utils/logger");
const errors_1 = require("../utils/errors");
const connection_1 = require("./connection");
const setup_1 = require("./setup");
const DEFAULT_PUBLISH_OPTIONS = {
    persistent: true,
    contentType: 'application/json',
};
function serializeMessage(payload, metadata = {}) {
    const message = {
        payload,
        metadata: {
            correlationId: metadata.correlationId ?? (0, uuid_1.v4)(),
            messageId: metadata.messageId ?? (0, uuid_1.v4)(),
            timestamp: metadata.timestamp ?? Date.now(),
            retryCount: metadata.retryCount ?? 0,
            headers: metadata.headers,
        },
    };
    return Buffer.from(JSON.stringify(message));
}
async function publishMessage(queueName, payload, metadata = {}) {
    const correlationId = metadata.correlationId ?? (0, uuid_1.v4)();
    const messageId = metadata.messageId ?? (0, uuid_1.v4)();
    let attempt = 0;
    const maxAttempts = 3;
    while (attempt < maxAttempts) {
        try {
            const channel = await (0, connection_1.getRabbitMQChannel)();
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
                throw new errors_1.QueueError('Channel write buffer full');
            }
            (0, logger_1.logInfo)('Message published to queue', {
                correlationId,
                messageId,
                queue: queueName,
            });
            return correlationId;
        }
        catch (error) {
            attempt++;
            (0, logger_1.logError)(`Failed to publish message (attempt ${attempt}/${maxAttempts})`, error, {
                correlationId,
                queue: queueName,
            });
            if (attempt >= maxAttempts) {
                throw new errors_1.QueueError(`Failed to publish message to ${queueName} after ${maxAttempts} attempts`, error);
            }
            await sleep(index_1.rabbitmqConfig.retryDelayMs * Math.pow(2, attempt - 1));
        }
    }
    throw new errors_1.QueueError(`Failed to publish message to ${queueName}`);
}
async function publishToRetryQueue(queueName, content, retryCount, correlationId) {
    const channel = await (0, connection_1.getRabbitMQChannel)();
    const retryQueueName = `${queueName}.retry`;
    const delay = index_1.rabbitmqConfig.retryDelayMs * Math.pow(2, retryCount);
    (0, logger_1.logDebug)('Publishing message to retry queue', {
        correlationId,
        queue: retryQueueName,
        retryCount,
        delayMs: delay,
    });
    const published = channel.publish(setup_1.RETRY_EXCHANGE, retryQueueName, content, {
        ...DEFAULT_PUBLISH_OPTIONS,
        correlationId,
        headers: {
            'x-retry-count': retryCount,
            'x-original-queue': queueName,
        },
    });
    if (!published) {
        throw new errors_1.QueueError('Failed to publish message to retry queue');
    }
}
/**
 * Publish a message directly to the dead letter queue for manual inspection.
 */
async function publishToDeadLetter(content, correlationId, reason) {
    const channel = await (0, connection_1.getRabbitMQChannel)();
    channel.publish('', index_1.queueNames.deadLetter, content, {
        ...DEFAULT_PUBLISH_OPTIONS,
        correlationId,
        headers: {
            'x-death-reason': reason,
        },
    });
    (0, logger_1.logInfo)('Message moved to dead letter queue', { correlationId, reason });
}
function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}
exports.messageProducer = {
    publish: publishMessage,
    publishToRetry: publishToRetryQueue,
    publishToDeadLetter,
};
