import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  APP_NAME: z.string().min(1).default('Order & Inventory Management System'),

  DATABASE_URL: z.string().url().or(z.string().startsWith('postgresql://')),

  RABBITMQ_URL: z.string().startsWith('amqp://'),
  RABBITMQ_PREFETCH_COUNT: z.coerce.number().int().positive().default(10),
  RABBITMQ_MAX_RETRIES: z.coerce.number().int().nonnegative().default(3),
  RABBITMQ_RETRY_DELAY_MS: z.coerce.number().int().positive().default(1000),
  RABBITMQ_CONNECTION_RETRY_MAX: z.coerce.number().int().positive().default(10),
  RABBITMQ_CONNECTION_RETRY_DELAY_MS: z.coerce.number().int().positive().default(1000),

  QUEUE_ORDER: z.string().min(1).default('order_queue'),
  QUEUE_ORDER_PROCESSING: z.string().min(1).default('order_queue'),
  QUEUE_INVENTORY_UPDATE: z.string().min(1).default('inventory.update'),
  QUEUE_NOTIFICATION: z.string().min(1).default('notification.send'),
  QUEUE_EMAIL: z.string().min(1).default('email_queue'),
  QUEUE_PDF: z.string().min(1).default('pdf_queue'),
  QUEUE_DLQ: z.string().min(1).default('dead.letter'),
  RABBITMQ_BACKOFF_FACTOR: z.coerce.number().int().positive().default(2),
  RABBITMQ_MAX_RETRY_DELAY_MS: z.coerce.number().int().positive().default(30_000),

  ORDER_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60_000),
  ORDER_RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().positive().default(5),
  IDEMPOTENCY_TTL_HOURS: z.coerce.number().int().positive().default(24),
  IDEMPOTENCY_KEY_TTL: z.coerce.number().int().positive().default(86_400),
  IDEMPOTENCY_ENABLED: z
    .string()
    .optional()
    .default('true')
    .transform((value) => value.toLowerCase() !== 'false'),
  ORDER_STOCK_CONFLICT_MAX_RETRIES: z.coerce.number().int().positive().default(3),

  REDIS_URL: z.string().optional(),

  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60_000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().positive().default(100),
  RATE_LIMIT_ENABLED: z
    .string()
    .optional()
    .default('true')
    .transform((value) => value.toLowerCase() !== 'false'),
  RATE_LIMIT_STORE: z.enum(['redis', 'memory']).default('memory'),

  JWT_ACCESS_SECRET: z.string().min(16),
  JWT_REFRESH_SECRET: z.string().min(16),
  JWT_ACCESS_EXPIRY: z.string().min(1).default('15m'),
  JWT_REFRESH_EXPIRY: z.string().min(1).default('7d'),
  BCRYPT_SALT_ROUNDS: z.coerce.number().int().min(10).max(15).default(12),

  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'http', 'verbose', 'debug', 'silly']).default('info'),
  LOG_FILE_PATH: z.string().min(1).default('logs/app.log'),
  LOG_MAX_SIZE: z.string().min(1).default('20m'),
  LOG_MAX_FILES: z.string().min(1).default('14d'),
});

export type EnvConfig = z.infer<typeof envSchema>;

function parseEnv(): EnvConfig {
  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    const formatted = result.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');

    throw new Error(`Environment validation failed:\n${formatted}`);
  }

  return result.data;
}

export const config = parseEnv();

export const isDevelopment = config.NODE_ENV === 'development';
export const isProduction = config.NODE_ENV === 'production';
export const isTest = config.NODE_ENV === 'test';

export const queueNames = {
  order: config.QUEUE_ORDER,
  orderProcessing: config.QUEUE_ORDER_PROCESSING,
  inventoryUpdate: config.QUEUE_INVENTORY_UPDATE,
  notification: config.QUEUE_NOTIFICATION,
  email: config.QUEUE_EMAIL,
  pdf: config.QUEUE_PDF,
  deadLetter: config.QUEUE_DLQ,
  orderDlq: `${config.QUEUE_ORDER}.dlq`,
  emailDlq: `${config.QUEUE_EMAIL}.dlq`,
  pdfDlq: `${config.QUEUE_PDF}.dlq`,
} as const;

export const rabbitmqConfig = {
  url: config.RABBITMQ_URL,
  prefetchCount: config.RABBITMQ_PREFETCH_COUNT,
  maxRetries: config.RABBITMQ_MAX_RETRIES,
  retryDelayMs: config.RABBITMQ_RETRY_DELAY_MS,
  backoffFactor: config.RABBITMQ_BACKOFF_FACTOR,
  maxRetryDelayMs: config.RABBITMQ_MAX_RETRY_DELAY_MS,
  connectionRetryMax: config.RABBITMQ_CONNECTION_RETRY_MAX,
  connectionRetryDelayMs: config.RABBITMQ_CONNECTION_RETRY_DELAY_MS,
} as const;

export const jwtConfig = {
  accessSecret: config.JWT_ACCESS_SECRET,
  refreshSecret: config.JWT_REFRESH_SECRET,
  accessExpiry: config.JWT_ACCESS_EXPIRY,
  refreshExpiry: config.JWT_REFRESH_EXPIRY,
} as const;

export const bcryptConfig = {
  saltRounds: config.BCRYPT_SALT_ROUNDS,
} as const;

export const rateLimitConfig = {
  windowMs: config.RATE_LIMIT_WINDOW_MS,
  maxRequests: config.RATE_LIMIT_MAX_REQUESTS,
} as const;

export const orderRateLimitConfig = {
  windowMs: config.ORDER_RATE_LIMIT_WINDOW_MS,
  maxRequests: config.ORDER_RATE_LIMIT_MAX_REQUESTS,
  enabled: config.RATE_LIMIT_ENABLED,
  store: config.RATE_LIMIT_STORE,
} as const;

export const idempotencyConfig = {
  ttlHours: config.IDEMPOTENCY_TTL_HOURS,
  ttlSeconds: config.IDEMPOTENCY_KEY_TTL,
  enabled: config.IDEMPOTENCY_ENABLED,
} as const;

export const redisConfig = {
  url: config.REDIS_URL,
} as const;

export const orderConfig = {
  stockConflictMaxRetries: config.ORDER_STOCK_CONFLICT_MAX_RETRIES,
} as const;

export const loggingConfig = {
  level: config.LOG_LEVEL,
  filePath: config.LOG_FILE_PATH,
  maxSize: config.LOG_MAX_SIZE,
  maxFiles: config.LOG_MAX_FILES,
} as const;
