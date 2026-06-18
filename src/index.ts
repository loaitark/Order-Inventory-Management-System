import { Server } from 'http';
import { config } from '@config/index';
import { logInfo, logError } from '@utils/logger';
import { connectDatabase, disconnectDatabase } from '@database/client';
import { connectRedis, disconnectRedis } from '@database/redis';
import { connectRabbitMQ, disconnectRabbitMQ } from '@queue/connection';
import { setupQueues } from '@queue/setup';
import { stopAllConsumers } from '@queue/consumer';
import { registerQueueConsumers } from '@modules/queue';
import {
  startIdempotencyCleanupJob,
  stopIdempotencyCleanupJob,
} from '@modules/common/jobs/idempotency-cleanup.job';
import createApp from './app';

let server: Server | null = null;
let isShuttingDown = false;

async function bootstrap(): Promise<void> {
  try {
    logInfo(`Starting ${config.APP_NAME}...`, {
      environment: config.NODE_ENV,
      port: config.PORT,
    });

    await connectDatabase();
    await connectRedis();
    await connectRabbitMQ();
    await setupQueues();
    await registerQueueConsumers();
    startIdempotencyCleanupJob();

    const app = createApp();

    server = app.listen(config.PORT, () => {
      logInfo(`Server listening on port ${config.PORT}`, {
        healthCheck: `http://localhost:${config.PORT}/health`,
        apiDocs: `http://localhost:${config.PORT}/api-docs`,
      });
    });

    setupGracefulShutdown();
  } catch (error) {
    logError('Failed to start application', error);
    process.exit(1);
  }
}

function setupGracefulShutdown(): void {
  const signals: NodeJS.Signals[] = ['SIGTERM', 'SIGINT'];

  for (const signal of signals) {
    process.on(signal, () => {
      void gracefulShutdown(signal);
    });
  }

  process.on('uncaughtException', (error) => {
    logError('Uncaught exception', error);
    void gracefulShutdown('uncaughtException');
  });

  process.on('unhandledRejection', (reason) => {
    logError('Unhandled rejection', reason);
  });
}

async function gracefulShutdown(signal: string): Promise<void> {
  if (isShuttingDown) {
    return;
  }

  isShuttingDown = true;
  logInfo(`Received ${signal}, starting graceful shutdown...`);

  const shutdownTimeout = setTimeout(() => {
    logError('Graceful shutdown timed out, forcing exit');
    process.exit(1);
  }, 30_000);

  try {
    if (server) {
      await new Promise<void>((resolve, reject) => {
        server!.close((err) => {
          if (err) reject(err);
          else resolve();
        });
      });
      logInfo('HTTP server closed');
    }

    await stopAllConsumers();
    stopIdempotencyCleanupJob();
    await disconnectRabbitMQ();
    await disconnectRedis();
    await disconnectDatabase();

    clearTimeout(shutdownTimeout);
    logInfo('Graceful shutdown completed');
    process.exit(0);
  } catch (error) {
    logError('Error during graceful shutdown', error);
    clearTimeout(shutdownTimeout);
    process.exit(1);
  }
}

void bootstrap();
