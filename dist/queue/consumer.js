"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.messageConsumer = void 0;
exports.startConsumer = startConsumer;
exports.stopConsumer = stopConsumer;
exports.stopAllConsumers = stopAllConsumers;
exports.registerInfrastructureConsumers = registerInfrastructureConsumers;
const index_1 = require("../config/index");
const logger_1 = require("../utils/logger");
const errors_1 = require("../utils/errors");
const connection_1 = require("./connection");
const queue_config_1 = require("../modules/queue/config/queue.config");
const job_service_1 = require("../modules/queue/services/job.service");
const activeConsumers = [];
function parseMessage(content) {
    try {
        const parsed = JSON.parse(content.toString());
        return parsed;
    }
    catch (error) {
        throw new errors_1.QueueError('Failed to parse message content', error);
    }
}
function getRetryCount(msg, message) {
    const headerCount = msg.properties.headers?.['x-retry-count'];
    if (typeof headerCount === 'number')
        return headerCount;
    if (typeof headerCount === 'string')
        return parseInt(headerCount, 10) || 0;
    return message?.metadata.retryCount ?? 0;
}
function getDlqName(queueName) {
    const workQueue = queue_config_1.allWorkQueues.find((q) => q.name === queueName);
    return workQueue?.dlqName ?? `${queueName}.dlq`;
}
function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}
function updateRetryCount(content, retryCount) {
    const parsed = JSON.parse(content.toString());
    parsed.metadata.retryCount = retryCount;
    if (parsed.payload && typeof parsed.payload === 'object' && 'retryCount' in parsed.payload) {
        parsed.payload.retryCount = retryCount;
    }
    return Buffer.from(JSON.stringify(parsed));
}
async function republishWithBackoff(queueName, content, retryCount, correlationId, failureReason) {
    const channel = await (0, connection_1.getRabbitMQChannel)();
    const delay = (0, queue_config_1.calculateBackoffDelay)(retryCount - 1);
    (0, logger_1.logWarn)('Scheduling message retry with exponential backoff', {
        correlationId,
        queue: queueName,
        retryCount,
        delayMs: delay,
        maxRetries: index_1.rabbitmqConfig.maxRetries,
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
        throw new errors_1.QueueError('Failed to republish message after backoff delay');
    }
}
async function moveToDlq(msg, queueName, correlationId, failureReason) {
    const channel = await (0, connection_1.getRabbitMQChannel)();
    const dlqName = getDlqName(queueName);
    try {
        const parsed = JSON.parse(msg.content.toString());
        const jobId = parsed.payload?.id;
        if (jobId) {
            job_service_1.jobService.updateJobStatus(jobId, 'dead_letter', {
                retryCount: parsed.payload?.retryCount ?? getRetryCount(msg),
                lastError: failureReason,
            });
        }
    }
    catch {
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
    (0, logger_1.logError)('Job moved to DLQ', undefined, {
        correlationId,
        queue: queueName,
        dlq: dlqName,
        failureReason,
    });
}
async function processMessage(msg, options) {
    const channel = await (0, connection_1.getRabbitMQChannel)();
    const { queueName, handler } = options;
    let correlationId = msg.properties.correlationId ?? 'unknown';
    let retryCount = getRetryCount(msg);
    const startTime = Date.now();
    try {
        const message = parseMessage(msg.content);
        correlationId = message.metadata.correlationId ?? correlationId;
        retryCount = getRetryCount(msg, message);
        (0, logger_1.logDebug)('Job processing started', {
            correlationId,
            queue: queueName,
            retryCount,
            messageId: message.metadata.messageId,
        });
        await handler(message.payload, message.metadata);
        channel.ack(msg);
        (0, logger_1.logInfo)('Message processed successfully', {
            correlationId,
            queue: queueName,
            duration: Date.now() - startTime,
            retryCount,
        });
    }
    catch (error) {
        const failureReason = error instanceof Error ? error.message : String(error);
        (0, logger_1.logError)('Job processing failed', error, {
            correlationId,
            queue: queueName,
            retryCount,
            duration: Date.now() - startTime,
        });
        if (retryCount < index_1.rabbitmqConfig.maxRetries) {
            const nextRetryCount = retryCount + 1;
            channel.ack(msg);
            try {
                await republishWithBackoff(queueName, msg.content, nextRetryCount, correlationId, failureReason);
            }
            catch (retryError) {
                (0, logger_1.logError)('Failed to schedule message retry', retryError, { correlationId });
                await moveToDlq(msg, queueName, correlationId, failureReason);
            }
        }
        else {
            channel.ack(msg);
            await moveToDlq(msg, queueName, correlationId, failureReason);
        }
    }
}
async function startConsumer(options) {
    const channel = await (0, connection_1.getRabbitMQChannel)();
    const prefetch = options.prefetchCount ?? index_1.rabbitmqConfig.prefetchCount;
    await channel.prefetch(prefetch);
    const { consumerTag } = await channel.consume(options.queueName, (msg) => {
        if (!msg) {
            (0, logger_1.logWarn)('Received null message, consumer may have been cancelled', {
                queue: options.queueName,
            });
            return;
        }
        void processMessage(msg, options);
    }, { noAck: false });
    activeConsumers.push({ queueName: options.queueName, consumerTag });
    (0, logger_1.logInfo)('Consumer started', {
        queue: options.queueName,
        consumerTag,
        prefetch,
    });
    return consumerTag;
}
async function stopConsumer(consumerTag) {
    const channel = await (0, connection_1.getRabbitMQChannel)();
    await channel.cancel(consumerTag);
    const index = activeConsumers.findIndex((c) => c.consumerTag === consumerTag);
    if (index !== -1) {
        activeConsumers.splice(index, 1);
    }
    (0, logger_1.logInfo)('Consumer stopped', { consumerTag });
}
async function stopAllConsumers() {
    const channel = await (0, connection_1.getRabbitMQChannel)();
    for (const consumer of [...activeConsumers]) {
        try {
            await channel.cancel(consumer.consumerTag);
            (0, logger_1.logInfo)('Consumer stopped during shutdown', {
                queue: consumer.queueName,
                consumerTag: consumer.consumerTag,
            });
        }
        catch (error) {
            (0, logger_1.logError)('Error stopping consumer', error, {
                consumerTag: consumer.consumerTag,
            });
        }
    }
    activeConsumers.length = 0;
}
async function registerInfrastructureConsumers() {
    (0, logger_1.logInfo)('Infrastructure consumers skipped — handled by queue module');
}
exports.messageConsumer = {
    start: startConsumer,
    stop: stopConsumer,
    stopAll: stopAllConsumers,
    registerInfrastructure: registerInfrastructureConsumers,
};
