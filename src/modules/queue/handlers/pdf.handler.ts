import { logInfo } from '@utils/logger';
import { PdfInvoicePayload, PdfSummaryPayload } from '../types/job.types';

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function generateInvoicePdf(payload: PdfInvoicePayload): Promise<void> {
  console.log(`📄 Generating PDF for order ${payload.orderId}`);
  console.log(`PDF content: ${JSON.stringify(payload.orderDetails ?? { orderId: payload.orderId })}`);

  await delay(1000);

  if (Math.random() < 0.1) {
    throw new Error('PDF generation failed');
  }

  logInfo('Invoice PDF generated (mock)', {
    orderId: payload.orderId,
    userId: payload.userId,
  });
}

export async function generateOrderSummaryPdf(payload: PdfSummaryPayload): Promise<void> {
  console.log(`📄 Generating PDF for order ${payload.orderId}`);
  console.log(`PDF content: ${JSON.stringify({ orderId: payload.orderId, type: 'summary' })}`);

  await delay(1000);

  if (Math.random() < 0.1) {
    throw new Error('PDF generation failed');
  }

  logInfo('Order summary PDF generated (mock)', {
    orderId: payload.orderId,
    userId: payload.userId,
  });
}
