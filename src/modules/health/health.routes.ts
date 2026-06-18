import { Router, Request, Response } from 'express';
import { checkDatabaseHealth } from '@database/client';
import { checkRabbitMQHealth } from '@queue/connection';
import { config } from '@config/index';

const healthRouter = Router();

healthRouter.get('/health', async (_req: Request, res: Response) => {
  const [databaseHealthy, rabbitmqHealthy] = await Promise.all([
    checkDatabaseHealth(),
    checkRabbitMQHealth(),
  ]);

  const isHealthy = databaseHealthy && rabbitmqHealthy;
  const statusCode = isHealthy ? 200 : 503;

  res.status(statusCode).json({
    success: isHealthy,
    status: isHealthy ? 'healthy' : 'unhealthy',
    timestamp: new Date().toISOString(),
    service: config.APP_NAME,
    version: '1.0.0',
    checks: {
      database: databaseHealthy ? 'up' : 'down',
      rabbitmq: rabbitmqHealthy ? 'up' : 'down',
    },
  });
});

healthRouter.get('/health/live', (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    status: 'alive',
    timestamp: new Date().toISOString(),
  });
});

healthRouter.get('/health/ready', async (_req: Request, res: Response) => {
  const [databaseHealthy, rabbitmqHealthy] = await Promise.all([
    checkDatabaseHealth(),
    checkRabbitMQHealth(),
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

export default healthRouter;
