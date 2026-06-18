import fs from 'fs';
import path from 'path';
import winston from 'winston';
import { loggingConfig, isDevelopment } from '@config/index';

const logsDir = path.dirname(loggingConfig.filePath);

if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir, { recursive: true });
}

const { combine, timestamp, errors, json, colorize, printf } = winston.format;

const consoleFormat = printf(({ level, message, timestamp: ts, correlationId, ...meta }) => {
  const correlation = correlationId ? ` [${correlationId}]` : '';
  const metaStr = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
  return `${ts} ${level}${correlation}: ${message}${metaStr}`;
});

const transports: winston.transport[] = [
  new winston.transports.Console({
    format: combine(
      colorize({ all: true }),
      timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
      errors({ stack: true }),
      consoleFormat,
    ),
  }),
  new winston.transports.File({
    filename: loggingConfig.filePath,
    maxsize: parseSize(loggingConfig.maxSize),
    maxFiles: parseMaxFiles(loggingConfig.maxFiles),
    format: combine(timestamp(), errors({ stack: true }), json()),
  }),
  new winston.transports.File({
    filename: path.join(logsDir, 'error.log'),
    level: 'error',
    maxsize: parseSize(loggingConfig.maxSize),
    maxFiles: parseMaxFiles(loggingConfig.maxFiles),
    format: combine(timestamp(), errors({ stack: true }), json()),
  }),
];

export const logger = winston.createLogger({
  level: loggingConfig.level,
  defaultMeta: { service: 'order-inventory-system' },
  transports,
  exitOnError: false,
});

if (isDevelopment) {
  logger.debug('Logger initialized in development mode');
}


function parseSize(size: string): number {
  const match = size.match(/^(\d+)([kmg]?)$/i);
  if (!match) return 20 * 1024 * 1024;

  const value = parseInt(match[1], 10);
  const unit = match[2].toLowerCase();

  switch (unit) {
    case 'k':
      return value * 1024;
    case 'm':
      return value * 1024 * 1024;
    case 'g':
      return value * 1024 * 1024 * 1024;
    default:
      return value;
  }
}

/**
 * Parse max files strings like "14d" into a number for Winston.
 */
function parseMaxFiles(maxFiles: string): number {
  const match = maxFiles.match(/^(\d+)d$/i);
  return match ? parseInt(match[1], 10) : 14;
}

export interface LogContext {
  correlationId?: string;
  [key: string]: unknown;
}

export function logInfo(message: string, context?: LogContext): void {
  logger.info(message, context);
}

export function logError(message: string, error?: unknown, context?: LogContext): void {
  const errorMeta =
    error instanceof Error
      ? { error: error.message, stack: error.stack }
      : error !== undefined
        ? { error }
        : {};

  logger.error(message, { ...context, ...errorMeta });
}

export function logWarn(message: string, context?: LogContext): void {
  logger.warn(message, context);
}

export function logDebug(message: string, context?: LogContext): void {
  logger.debug(message, context);
}

/** Morgan stream integration for HTTP request logging */
export const morganStream = {
  write: (message: string): void => {
    logger.http(message.trim());
  },
};
