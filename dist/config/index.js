"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.loggingConfig = exports.orderConfig = exports.redisConfig = exports.idempotencyConfig = exports.orderRateLimitConfig = exports.rateLimitConfig = exports.bcryptConfig = exports.jwtConfig = exports.rabbitmqConfig = exports.queueNames = exports.isTest = exports.isProduction = exports.isDevelopment = exports.config = void 0;
const dotenv_1 = __importDefault(require("dotenv"));
const zod_1 = require("zod");
dotenv_1.default.config();
const envSchema = zod_1.z.object({
    NODE_ENV: zod_1.z.enum(['development', 'production', 'test']).default('development'),
    PORT: zod_1.z.coerce.number().int().positive().default(3000),
    APP_NAME: zod_1.z.string().min(1).default('Order & Inventory Management System'),
    DATABASE_URL: zod_1.z.string().url().or(zod_1.z.string().startsWith('postgresql://')),
    RABBITMQ_URL: zod_1.z.string().startsWith('amqp://'),
    RABBITMQ_PREFETCH_COUNT: zod_1.z.coerce.number().int().positive().default(10),
    RABBITMQ_MAX_RETRIES: zod_1.z.coerce.number().int().nonnegative().default(3),
    RABBITMQ_RETRY_DELAY_MS: zod_1.z.coerce.number().int().positive().default(1000),
    RABBITMQ_CONNECTION_RETRY_MAX: zod_1.z.coerce.number().int().positive().default(10),
    RABBITMQ_CONNECTION_RETRY_DELAY_MS: zod_1.z.coerce.number().int().positive().default(1000),
    QUEUE_ORDER: zod_1.z.string().min(1).default('order_queue'),
    QUEUE_ORDER_PROCESSING: zod_1.z.string().min(1).default('order_queue'),
    QUEUE_INVENTORY_UPDATE: zod_1.z.string().min(1).default('inventory.update'),
    QUEUE_NOTIFICATION: zod_1.z.string().min(1).default('notification.send'),
    QUEUE_EMAIL: zod_1.z.string().min(1).default('email_queue'),
    QUEUE_PDF: zod_1.z.string().min(1).default('pdf_queue'),
    QUEUE_DLQ: zod_1.z.string().min(1).default('dead.letter'),
    RABBITMQ_BACKOFF_FACTOR: zod_1.z.coerce.number().int().positive().default(2),
    RABBITMQ_MAX_RETRY_DELAY_MS: zod_1.z.coerce.number().int().positive().default(30000),
    ORDER_RATE_LIMIT_WINDOW_MS: zod_1.z.coerce.number().int().positive().default(60000),
    ORDER_RATE_LIMIT_MAX_REQUESTS: zod_1.z.coerce.number().int().positive().default(5),
    IDEMPOTENCY_TTL_HOURS: zod_1.z.coerce.number().int().positive().default(24),
    IDEMPOTENCY_KEY_TTL: zod_1.z.coerce.number().int().positive().default(86400),
    IDEMPOTENCY_ENABLED: zod_1.z
        .string()
        .optional()
        .default('true')
        .transform((value) => value.toLowerCase() !== 'false'),
    ORDER_STOCK_CONFLICT_MAX_RETRIES: zod_1.z.coerce.number().int().positive().default(3),
    REDIS_URL: zod_1.z.string().optional(),
    RATE_LIMIT_WINDOW_MS: zod_1.z.coerce.number().int().positive().default(60000),
    RATE_LIMIT_MAX_REQUESTS: zod_1.z.coerce.number().int().positive().default(100),
    RATE_LIMIT_ENABLED: zod_1.z
        .string()
        .optional()
        .default('true')
        .transform((value) => value.toLowerCase() !== 'false'),
    RATE_LIMIT_STORE: zod_1.z.enum(['redis', 'memory']).default('memory'),
    JWT_ACCESS_SECRET: zod_1.z.string().min(16),
    JWT_REFRESH_SECRET: zod_1.z.string().min(16),
    JWT_ACCESS_EXPIRY: zod_1.z.string().min(1).default('15m'),
    JWT_REFRESH_EXPIRY: zod_1.z.string().min(1).default('7d'),
    BCRYPT_SALT_ROUNDS: zod_1.z.coerce.number().int().min(10).max(15).default(12),
    LOG_LEVEL: zod_1.z.enum(['error', 'warn', 'info', 'http', 'verbose', 'debug', 'silly']).default('info'),
    LOG_FILE_PATH: zod_1.z.string().min(1).default('logs/app.log'),
    LOG_MAX_SIZE: zod_1.z.string().min(1).default('20m'),
    LOG_MAX_FILES: zod_1.z.string().min(1).default('14d'),
});
function parseEnv() {
    const result = envSchema.safeParse(process.env);
    if (!result.success) {
        const formatted = result.error.issues
            .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
            .join('\n');
        throw new Error(`Environment validation failed:\n${formatted}`);
    }
    return result.data;
}
exports.config = parseEnv();
exports.isDevelopment = exports.config.NODE_ENV === 'development';
exports.isProduction = exports.config.NODE_ENV === 'production';
exports.isTest = exports.config.NODE_ENV === 'test';
exports.queueNames = {
    order: exports.config.QUEUE_ORDER,
    orderProcessing: exports.config.QUEUE_ORDER_PROCESSING,
    inventoryUpdate: exports.config.QUEUE_INVENTORY_UPDATE,
    notification: exports.config.QUEUE_NOTIFICATION,
    email: exports.config.QUEUE_EMAIL,
    pdf: exports.config.QUEUE_PDF,
    deadLetter: exports.config.QUEUE_DLQ,
    orderDlq: `${exports.config.QUEUE_ORDER}.dlq`,
    emailDlq: `${exports.config.QUEUE_EMAIL}.dlq`,
    pdfDlq: `${exports.config.QUEUE_PDF}.dlq`,
};
exports.rabbitmqConfig = {
    url: exports.config.RABBITMQ_URL,
    prefetchCount: exports.config.RABBITMQ_PREFETCH_COUNT,
    maxRetries: exports.config.RABBITMQ_MAX_RETRIES,
    retryDelayMs: exports.config.RABBITMQ_RETRY_DELAY_MS,
    backoffFactor: exports.config.RABBITMQ_BACKOFF_FACTOR,
    maxRetryDelayMs: exports.config.RABBITMQ_MAX_RETRY_DELAY_MS,
    connectionRetryMax: exports.config.RABBITMQ_CONNECTION_RETRY_MAX,
    connectionRetryDelayMs: exports.config.RABBITMQ_CONNECTION_RETRY_DELAY_MS,
};
exports.jwtConfig = {
    accessSecret: exports.config.JWT_ACCESS_SECRET,
    refreshSecret: exports.config.JWT_REFRESH_SECRET,
    accessExpiry: exports.config.JWT_ACCESS_EXPIRY,
    refreshExpiry: exports.config.JWT_REFRESH_EXPIRY,
};
exports.bcryptConfig = {
    saltRounds: exports.config.BCRYPT_SALT_ROUNDS,
};
exports.rateLimitConfig = {
    windowMs: exports.config.RATE_LIMIT_WINDOW_MS,
    maxRequests: exports.config.RATE_LIMIT_MAX_REQUESTS,
};
exports.orderRateLimitConfig = {
    windowMs: exports.config.ORDER_RATE_LIMIT_WINDOW_MS,
    maxRequests: exports.config.ORDER_RATE_LIMIT_MAX_REQUESTS,
    enabled: exports.config.RATE_LIMIT_ENABLED,
    store: exports.config.RATE_LIMIT_STORE,
};
exports.idempotencyConfig = {
    ttlHours: exports.config.IDEMPOTENCY_TTL_HOURS,
    ttlSeconds: exports.config.IDEMPOTENCY_KEY_TTL,
    enabled: exports.config.IDEMPOTENCY_ENABLED,
};
exports.redisConfig = {
    url: exports.config.REDIS_URL,
};
exports.orderConfig = {
    stockConflictMaxRetries: exports.config.ORDER_STOCK_CONFLICT_MAX_RETRIES,
};
exports.loggingConfig = {
    level: exports.config.LOG_LEVEL,
    filePath: exports.config.LOG_FILE_PATH,
    maxSize: exports.config.LOG_MAX_SIZE,
    maxFiles: exports.config.LOG_MAX_FILES,
};
