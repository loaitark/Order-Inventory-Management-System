"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.morganStream = exports.logger = void 0;
exports.logInfo = logInfo;
exports.logError = logError;
exports.logWarn = logWarn;
exports.logDebug = logDebug;
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
const winston_1 = __importDefault(require("winston"));
const index_1 = require("../config/index");
const logsDir = path_1.default.dirname(index_1.loggingConfig.filePath);
if (!fs_1.default.existsSync(logsDir)) {
    fs_1.default.mkdirSync(logsDir, { recursive: true });
}
const { combine, timestamp, errors, json, colorize, printf } = winston_1.default.format;
const consoleFormat = printf(({ level, message, timestamp: ts, correlationId, ...meta }) => {
    const correlation = correlationId ? ` [${correlationId}]` : '';
    const metaStr = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
    return `${ts} ${level}${correlation}: ${message}${metaStr}`;
});
const transports = [
    new winston_1.default.transports.Console({
        format: combine(colorize({ all: true }), timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }), errors({ stack: true }), consoleFormat),
    }),
    new winston_1.default.transports.File({
        filename: index_1.loggingConfig.filePath,
        maxsize: parseSize(index_1.loggingConfig.maxSize),
        maxFiles: parseMaxFiles(index_1.loggingConfig.maxFiles),
        format: combine(timestamp(), errors({ stack: true }), json()),
    }),
    new winston_1.default.transports.File({
        filename: path_1.default.join(logsDir, 'error.log'),
        level: 'error',
        maxsize: parseSize(index_1.loggingConfig.maxSize),
        maxFiles: parseMaxFiles(index_1.loggingConfig.maxFiles),
        format: combine(timestamp(), errors({ stack: true }), json()),
    }),
];
exports.logger = winston_1.default.createLogger({
    level: index_1.loggingConfig.level,
    defaultMeta: { service: 'order-inventory-system' },
    transports,
    exitOnError: false,
});
if (index_1.isDevelopment) {
    exports.logger.debug('Logger initialized in development mode');
}
function parseSize(size) {
    const match = size.match(/^(\d+)([kmg]?)$/i);
    if (!match)
        return 20 * 1024 * 1024;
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
function parseMaxFiles(maxFiles) {
    const match = maxFiles.match(/^(\d+)d$/i);
    return match ? parseInt(match[1], 10) : 14;
}
function logInfo(message, context) {
    exports.logger.info(message, context);
}
function logError(message, error, context) {
    const errorMeta = error instanceof Error
        ? { error: error.message, stack: error.stack }
        : error !== undefined
            ? { error }
            : {};
    exports.logger.error(message, { ...context, ...errorMeta });
}
function logWarn(message, context) {
    exports.logger.warn(message, context);
}
function logDebug(message, context) {
    exports.logger.debug(message, context);
}
/** Morgan stream integration for HTTP request logging */
exports.morganStream = {
    write: (message) => {
        exports.logger.http(message.trim());
    },
};
