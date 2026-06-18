"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const client_1 = require("../../database/client");
const connection_1 = require("../../queue/connection");
const index_1 = require("../../config/index");
const healthRouter = (0, express_1.Router)();
healthRouter.get('/health', async (_req, res) => {
    const [databaseHealthy, rabbitmqHealthy] = await Promise.all([
        (0, client_1.checkDatabaseHealth)(),
        (0, connection_1.checkRabbitMQHealth)(),
    ]);
    const isHealthy = databaseHealthy && rabbitmqHealthy;
    const statusCode = isHealthy ? 200 : 503;
    res.status(statusCode).json({
        success: isHealthy,
        status: isHealthy ? 'healthy' : 'unhealthy',
        timestamp: new Date().toISOString(),
        service: index_1.config.APP_NAME,
        version: '1.0.0',
        checks: {
            database: databaseHealthy ? 'up' : 'down',
            rabbitmq: rabbitmqHealthy ? 'up' : 'down',
        },
    });
});
healthRouter.get('/health/live', (_req, res) => {
    res.status(200).json({
        success: true,
        status: 'alive',
        timestamp: new Date().toISOString(),
    });
});
healthRouter.get('/health/ready', async (_req, res) => {
    const [databaseHealthy, rabbitmqHealthy] = await Promise.all([
        (0, client_1.checkDatabaseHealth)(),
        (0, connection_1.checkRabbitMQHealth)(),
    ]);
    const isReady = databaseHealthy && rabbitmqHealthy;
    res.status(isReady ? 200 : 503).json({
        success: isReady,
        status: isReady ? 'ready' : 'not_ready',
        timestamp: new Date().toISOString(),
        checks: {
            database: databaseHealthy ? 'up' : 'down',
            rabbitmq: rabbitmqHealthy ? 'up' : 'down',
        },
    });
});
exports.default = healthRouter;
