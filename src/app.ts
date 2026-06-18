import express, { Application } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { config } from '@config/index';
import { morganStream } from '@utils/logger';
import {
  correlationIdMiddleware,
  notFoundHandler,
  globalErrorHandler,
} from '@middleware/error.middleware';
import healthRouter from '@modules/health/health.routes';
import authRouter from '@modules/auth/auth.routes';
import productRouter from '@modules/products/product.routes';
import orderRouter from '@modules/orders/order.routes';
import { setupSwagger } from './swagger/setup';

export function createApp(): Application {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: config.NODE_ENV === 'production' ? false : true,
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  app.use(correlationIdMiddleware);

  app.use(
    morgan(config.NODE_ENV === 'production' ? 'combined' : 'dev', {
      stream: morganStream,
    }),
  );

  setupSwagger(app);

  app.use(healthRouter);
  app.use(authRouter);
  app.use(productRouter);
  app.use(orderRouter);

  app.use(notFoundHandler);
  app.use(globalErrorHandler);

  return app;
}

export default createApp;
