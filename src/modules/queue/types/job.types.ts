export enum OrderJobType {
  ORDER_CREATED = 'ORDER_CREATED',
  ORDER_COMPLETED = 'ORDER_COMPLETED',
  ORDER_CANCELLED = 'ORDER_CANCELLED',
}

export enum EmailJobType {
  ORDER_CONFIRMATION = 'ORDER_CONFIRMATION',
  ORDER_COMPLETED = 'ORDER_COMPLETED',
  ORDER_CANCELLED = 'ORDER_CANCELLED',
}

export enum PdfJobType {
  INVOICE_GENERATION = 'INVOICE_GENERATION',
  ORDER_SUMMARY = 'ORDER_SUMMARY',
}

export type JobType = OrderJobType | EmailJobType | PdfJobType;

export interface BaseJob<T = unknown> {
  id: string;
  type: JobType;
  payload: T;
  timestamp: string;
  retryCount: number;
  correlationId: string;
  userId: string;
  orderId: string;
}

export interface OrderCreatedPayload {
  orderId: string;
  userId: string;
  items: Array<{ productId: string; quantity: number; priceAtPurchase?: number }>;
  totalAmount: number;
  userEmail?: string;
  orderDetails?: unknown;
}

export interface OrderStatusPayload {
  orderId: string;
  userId: string;
  userEmail?: string;
}

export interface EmailConfirmationPayload {
  orderId: string;
  userId: string;
  email: string;
  orderDetails?: unknown;
}

export interface EmailStatusPayload {
  orderId: string;
  userId: string;
  email: string;
}

export interface PdfInvoicePayload {
  orderId: string;
  userId: string;
  orderDetails?: unknown;
}

export interface PdfSummaryPayload {
  orderId: string;
  userId: string;
}

export type JobStatus = 'pending' | 'processing' | 'completed' | 'failed' | 'dead_letter';

export interface JobStatusRecord {
  jobId: string;
  status: JobStatus;
  retryCount: number;
  lastError?: string;
  createdAt: string;
  updatedAt: string;
  queueName?: string;
  jobType?: string;
  orderId?: string;
  userId?: string;
}
