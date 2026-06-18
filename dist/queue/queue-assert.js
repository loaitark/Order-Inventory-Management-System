"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.assertWorkQueue = assertWorkQueue;
const logger_1 = require("../utils/logger");
const connection_1 = require("./connection");
function isPreconditionFailed(error) {
    return (error instanceof Error &&
        (error.message.includes('PRECONDITION_FAILED') || error.message.includes('406')));
}
async function assertWorkQueue(channel, definition) {
    const args = {};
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
        (0, logger_1.logDebug)('Work queue configured', { queue: definition.name });
        return channel;
    }
    catch (error) {
        if (!isPreconditionFailed(error)) {
            throw error;
        }
        (0, logger_1.logWarn)('Queue exists with different arguments, recreating', { queue: definition.name });
        const freshChannel = await connection_1.rabbitMQConnection.recreateChannel();
        try {
            await freshChannel.deleteQueue(definition.name);
        }
        catch (deleteError) {
            (0, logger_1.logWarn)('Could not delete queue before recreate', {
                queue: definition.name,
                error: deleteError instanceof Error ? deleteError.message : deleteError,
            });
        }
        await freshChannel.assertQueue(definition.name, options);
        (0, logger_1.logDebug)('Work queue reconfigured', { queue: definition.name });
        return freshChannel;
    }
}
