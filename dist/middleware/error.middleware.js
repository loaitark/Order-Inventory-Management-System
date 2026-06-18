"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.correlationIdMiddleware = correlationIdMiddleware;
exports.notFoundHandler = notFoundHandler;
exports.globalErrorHandler = globalErrorHandler;
const uuid_1 = require("uuid");
const errors_1 = require("../utils/errors");
const logger_1 = require("../utils/logger");
function correlationIdMiddleware(req, res, next) {
    const correlationId = req.headers['x-correlation-id'] ||
        req.headers['x-request-id'] ||
        (0, uuid_1.v4)();
    req.correlationId = correlationId;
    res.setHeader('X-Correlation-Id', correlationId);
    next();
}
function notFoundHandler(req, res) {
    const { statusCode, body } = (0, errors_1.formatErrorResponse)(new errors_1.NotFoundError(`Route ${req.method} ${req.path} not found`), req.correlationId);
    res.status(statusCode).json(body);
}
function globalErrorHandler(err, req, res, _next) {
    const { statusCode, body } = (0, errors_1.formatErrorResponse)(err, req.correlationId);
    if (statusCode >= 500) {
        (0, logger_1.logError)('Unhandled server error', err, { correlationId: req.correlationId });
    }
    res.status(statusCode).json(body);
}
