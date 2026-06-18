"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.calculateBackoffDelay = exports.retryConfig = exports.queueConfig = exports.jobService = exports.pdfProducer = exports.emailProducer = exports.orderProducer = void 0;
exports.registerQueueConsumers = registerQueueConsumers;
const logger_1 = require("../../utils/logger");
const order_consumer_1 = require("./consumers/order.consumer");
const email_consumer_1 = require("./consumers/email.consumer");
const pdf_consumer_1 = require("./consumers/pdf.consumer");
async function registerQueueConsumers() {
    await (0, order_consumer_1.startOrderConsumer)();
    await (0, email_consumer_1.startEmailConsumer)();
    await (0, pdf_consumer_1.startPdfConsumer)();
    (0, logger_1.logInfo)('Background job consumers registered', {
        queues: ['order_queue', 'email_queue', 'pdf_queue'],
    });
}
var order_producer_1 = require("./producers/order.producer");
Object.defineProperty(exports, "orderProducer", { enumerable: true, get: function () { return order_producer_1.orderProducer; } });
var email_producer_1 = require("./producers/email.producer");
Object.defineProperty(exports, "emailProducer", { enumerable: true, get: function () { return email_producer_1.emailProducer; } });
var pdf_producer_1 = require("./producers/pdf.producer");
Object.defineProperty(exports, "pdfProducer", { enumerable: true, get: function () { return pdf_producer_1.pdfProducer; } });
var job_service_1 = require("./services/job.service");
Object.defineProperty(exports, "jobService", { enumerable: true, get: function () { return job_service_1.jobService; } });
var queue_config_1 = require("./config/queue.config");
Object.defineProperty(exports, "queueConfig", { enumerable: true, get: function () { return queue_config_1.queueConfig; } });
Object.defineProperty(exports, "retryConfig", { enumerable: true, get: function () { return queue_config_1.retryConfig; } });
Object.defineProperty(exports, "calculateBackoffDelay", { enumerable: true, get: function () { return queue_config_1.calculateBackoffDelay; } });
