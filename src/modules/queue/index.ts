import { logInfo } from '@utils/logger';
import { startOrderConsumer } from './consumers/order.consumer';
import { startEmailConsumer } from './consumers/email.consumer';
import { startPdfConsumer } from './consumers/pdf.consumer';

export async function registerQueueConsumers(): Promise<void> {
  await startOrderConsumer();
  await startEmailConsumer();
  await startPdfConsumer();

  logInfo('Background job consumers registered', {
    queues: ['order_queue', 'email_queue', 'pdf_queue'],
  });
}

export { orderProducer } from './producers/order.producer';
export { emailProducer } from './producers/email.producer';
export { pdfProducer } from './producers/pdf.producer';
export { jobService } from './services/job.service';
export { queueConfig, retryConfig, calculateBackoffDelay } from './config/queue.config';
