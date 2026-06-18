import { logInfo } from '@utils/logger';
import {
  EmailConfirmationPayload,
  EmailStatusPayload,
} from '../types/job.types';

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function sendOrderConfirmationEmail(
  payload: EmailConfirmationPayload,
): Promise<void> {
  const subject = `Order Confirmation - ${payload.orderId}`;
  const body = `Thank you for your order!\n\nOrder ID: ${payload.orderId}\nDetails: ${JSON.stringify(payload.orderDetails ?? {})}`;

  console.log(`📧 Sending email to ${payload.email}`);
  console.log(`Subject: ${subject}`);
  console.log(`Body: ${body}`);

  await delay(500);

  if (Math.random() < 0.1) {
    throw new Error('Email service unavailable');
  }

  logInfo('Order confirmation email sent (mock)', {
    orderId: payload.orderId,
    userId: payload.userId,
    email: payload.email,
  });
}

export async function sendOrderCompletionEmail(payload: EmailStatusPayload): Promise<void> {
  const subject = `Order Completed - ${payload.orderId}`;
  const body = `Your order ${payload.orderId} has been completed. Thank you for shopping with us!`;

  console.log(`📧 Sending email to ${payload.email}`);
  console.log(`Subject: ${subject}`);
  console.log(`Body: ${body}`);

  await delay(500);

  if (Math.random() < 0.1) {
    throw new Error('Email service unavailable');
  }

  logInfo('Order completion email sent (mock)', {
    orderId: payload.orderId,
    userId: payload.userId,
    email: payload.email,
  });
}

export async function sendOrderCancellationEmail(payload: EmailStatusPayload): Promise<void> {
  const subject = `Order Cancelled - ${payload.orderId}`;
  const body = `Your order ${payload.orderId} has been cancelled. If you have questions, please contact support.`;

  console.log(`📧 Sending email to ${payload.email}`);
  console.log(`Subject: ${subject}`);
  console.log(`Body: ${body}`);

  await delay(500);

  if (Math.random() < 0.1) {
    throw new Error('Email service unavailable');
  }

  logInfo('Order cancellation email sent (mock)', {
    orderId: payload.orderId,
    userId: payload.userId,
    email: payload.email,
  });
}
