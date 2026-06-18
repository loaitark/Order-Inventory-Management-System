"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.allWorkQueues = exports.retryConfig = exports.consumerSettings = exports.dlqNames = exports.queueConfig = exports.RETRY_EXCHANGE = exports.DEAD_LETTER_EXCHANGE = void 0;
exports.calculateBackoffDelay = calculateBackoffDelay;
const index_1 = require("../../../config/index");
exports.DEAD_LETTER_EXCHANGE = 'dead_letter_exchange';
exports.RETRY_EXCHANGE = 'retry.exchange';
exports.queueConfig = {
    orderQueue: {
        name: index_1.queueNames.order,
        dlqName: index_1.queueNames.orderDlq,
        durable: true,
        arguments: {
            'x-dead-letter-exchange': exports.DEAD_LETTER_EXCHANGE,
            'x-dead-letter-routing-key': index_1.queueNames.orderDlq,
            'x-message-ttl': 60000,
            'x-max-length': 10000,
        },
    },
    emailQueue: {
        name: index_1.queueNames.email,
        dlqName: index_1.queueNames.emailDlq,
        durable: true,
        arguments: {
            'x-dead-letter-exchange': exports.DEAD_LETTER_EXCHANGE,
            'x-dead-letter-routing-key': index_1.queueNames.emailDlq,
            'x-message-ttl': 60000,
            'x-max-length': 5000,
        },
    },
    pdfQueue: {
        name: index_1.queueNames.pdf,
        dlqName: index_1.queueNames.pdfDlq,
        durable: true,
        arguments: {
            'x-dead-letter-exchange': exports.DEAD_LETTER_EXCHANGE,
            'x-dead-letter-routing-key': index_1.queueNames.pdfDlq,
            'x-message-ttl': 60000,
            'x-max-length': 5000,
        },
    },
};
exports.dlqNames = [
    exports.queueConfig.orderQueue.dlqName,
    exports.queueConfig.emailQueue.dlqName,
    exports.queueConfig.pdfQueue.dlqName,
];
exports.consumerSettings = {
    prefetch: 1,
    noAck: false,
    consumerTags: {
        order: 'order-consumer',
        email: 'email-consumer',
        pdf: 'pdf-consumer',
    },
};
exports.retryConfig = {
    maxRetries: index_1.rabbitmqConfig.maxRetries,
    baseDelayMs: index_1.rabbitmqConfig.retryDelayMs,
    backoffFactor: index_1.rabbitmqConfig.backoffFactor,
    maxDelayMs: index_1.rabbitmqConfig.maxRetryDelayMs,
};
function calculateBackoffDelay(retryCount) {
    const delay = exports.retryConfig.baseDelayMs * Math.pow(exports.retryConfig.backoffFactor, retryCount);
    return Math.min(delay, exports.retryConfig.maxDelayMs);
}
exports.allWorkQueues = [
    exports.queueConfig.orderQueue,
    exports.queueConfig.emailQueue,
    exports.queueConfig.pdfQueue,
];
