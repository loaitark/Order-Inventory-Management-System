"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const index_1 = require("./config/index");
const logger_1 = require("./utils/logger");
const client_1 = require("./database/client");
const redis_1 = require("./database/redis");
const connection_1 = require("./queue/connection");
const setup_1 = require("./queue/setup");
const consumer_1 = require("./queue/consumer");
const queue_1 = require("./modules/queue");
const idempotency_cleanup_job_1 = require("./modules/common/jobs/idempotency-cleanup.job");
const app_1 = __importDefault(require("./app"));
let server = null;
let isShuttingDown = false;
async function bootstrap() {
    try {
        (0, logger_1.logInfo)(`Starting ${index_1.config.APP_NAME}...`, {
            environment: index_1.config.NODE_ENV,
            port: index_1.config.PORT,
        });
        await (0, client_1.connectDatabase)();
        await (0, redis_1.connectRedis)();
        await (0, connection_1.connectRabbitMQ)();
        await (0, setup_1.setupQueues)();
        await (0, queue_1.registerQueueConsumers)();
        (0, idempotency_cleanup_job_1.startIdempotencyCleanupJob)();
        const app = (0, app_1.default)();
        server = app.listen(index_1.config.PORT, () => {
            (0, logger_1.logInfo)(`Server listening on port ${index_1.config.PORT}`, {
                healthCheck: `http://localhost:${index_1.config.PORT}/health`,
                apiDocs: `http://localhost:${index_1.config.PORT}/api-docs`,
            });
        });
        setupGracefulShutdown();
    }
    catch (error) {
        (0, logger_1.logError)('Failed to start application', error);
        process.exit(1);
    }
}
function setupGracefulShutdown() {
    const signals = ['SIGTERM', 'SIGINT'];
    for (const signal of signals) {
        process.on(signal, () => {
            void gracefulShutdown(signal);
        });
    }
    process.on('uncaughtException', (error) => {
        (0, logger_1.logError)('Uncaught exception', error);
        void gracefulShutdown('uncaughtException');
    });
    process.on('unhandledRejection', (reason) => {
        (0, logger_1.logError)('Unhandled rejection', reason);
    });
}
async function gracefulShutdown(signal) {
    if (isShuttingDown) {
        return;
    }
    isShuttingDown = true;
    (0, logger_1.logInfo)(`Received ${signal}, starting graceful shutdown...`);
    const shutdownTimeout = setTimeout(() => {
        (0, logger_1.logError)('Graceful shutdown timed out, forcing exit');
        process.exit(1);
    }, 30000);
    try {
        if (server) {
            await new Promise((resolve, reject) => {
                server.close((err) => {
                    if (err)
                        reject(err);
                    else
                        resolve();
                });
            });
            (0, logger_1.logInfo)('HTTP server closed');
        }
        await (0, consumer_1.stopAllConsumers)();
        (0, idempotency_cleanup_job_1.stopIdempotencyCleanupJob)();
        await (0, connection_1.disconnectRabbitMQ)();
        await (0, redis_1.disconnectRedis)();
        await (0, client_1.disconnectDatabase)();
        clearTimeout(shutdownTimeout);
        (0, logger_1.logInfo)('Graceful shutdown completed');
        process.exit(0);
    }
    catch (error) {
        (0, logger_1.logError)('Error during graceful shutdown', error);
        clearTimeout(shutdownTimeout);
        process.exit(1);
    }
}
void bootstrap();
