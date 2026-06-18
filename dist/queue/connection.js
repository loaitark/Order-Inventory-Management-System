"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.rabbitMQConnection = void 0;
exports.connectRabbitMQ = connectRabbitMQ;
exports.disconnectRabbitMQ = disconnectRabbitMQ;
exports.checkRabbitMQHealth = checkRabbitMQHealth;
exports.getRabbitMQChannel = getRabbitMQChannel;
const amqplib_1 = __importDefault(require("amqplib"));
const index_1 = require("../config/index");
const logger_1 = require("../utils/logger");
const errors_1 = require("../utils/errors");
class RabbitMQConnectionManager {
    constructor() {
        this.connection = null;
        this.channel = null;
        this.isConnecting = false;
        this.isShuttingDown = false;
        this.reconnectAttempt = 0;
        this.reconnectTimer = null;
    }
    async connect() {
        if (this.channel && this.connection) {
            return this.channel;
        }
        if (this.isConnecting) {
            return this.waitForConnection();
        }
        this.isConnecting = true;
        try {
            (0, logger_1.logInfo)('Connecting to RabbitMQ...', { url: maskUrl(index_1.rabbitmqConfig.url) });
            const conn = await amqplib_1.default.connect(index_1.rabbitmqConfig.url, {
                heartbeat: 60,
            });
            this.connection = conn;
            this.reconnectAttempt = 0;
            conn.on('error', (err) => {
                (0, logger_1.logError)('RabbitMQ connection error', err);
                if (!this.isShuttingDown) {
                    this.handleDisconnect();
                }
            });
            conn.on('close', () => {
                (0, logger_1.logWarn)('RabbitMQ connection closed');
                if (!this.isShuttingDown) {
                    this.handleDisconnect();
                }
            });
            const ch = await conn.createChannel();
            await ch.prefetch(index_1.rabbitmqConfig.prefetchCount);
            ch.on('error', (err) => {
                (0, logger_1.logError)('RabbitMQ channel error', err);
            });
            ch.on('close', () => {
                (0, logger_1.logWarn)('RabbitMQ channel closed');
                this.channel = null;
            });
            this.channel = ch;
            (0, logger_1.logInfo)('RabbitMQ connected successfully');
            return ch;
        }
        catch (error) {
            (0, logger_1.logError)('Failed to connect to RabbitMQ', error);
            this.isConnecting = false;
            await this.scheduleReconnect();
            throw new errors_1.QueueError('Failed to connect to RabbitMQ', error);
        }
        finally {
            this.isConnecting = false;
        }
    }
    async getChannel() {
        if (this.channel) {
            return this.channel;
        }
        return this.connect();
    }
    async recreateChannel() {
        if (this.channel) {
            try {
                await this.channel.close();
            }
            catch {
                // Channel may already be closed after a broker error
            }
            this.channel = null;
        }
        if (!this.connection) {
            return this.connect();
        }
        const ch = await this.connection.createChannel();
        await ch.prefetch(index_1.rabbitmqConfig.prefetchCount);
        ch.on('error', (err) => {
            (0, logger_1.logError)('RabbitMQ channel error', err);
        });
        ch.on('close', () => {
            (0, logger_1.logWarn)('RabbitMQ channel closed');
            this.channel = null;
        });
        this.channel = ch;
        return ch;
    }
    async isHealthy() {
        try {
            if (!this.connection || !this.channel) {
                return false;
            }
            return true;
        }
        catch {
            return false;
        }
    }
    async disconnect() {
        this.isShuttingDown = true;
        if (this.reconnectTimer) {
            clearTimeout(this.reconnectTimer);
            this.reconnectTimer = null;
        }
        try {
            if (this.channel) {
                await this.channel.close();
                this.channel = null;
            }
            if (this.connection) {
                await this.connection.close();
                this.connection = null;
            }
            (0, logger_1.logInfo)('RabbitMQ disconnected successfully');
        }
        catch (error) {
            (0, logger_1.logError)('Error disconnecting from RabbitMQ', error);
        }
    }
    handleDisconnect() {
        this.connection = null;
        this.channel = null;
        if (!this.isShuttingDown) {
            void this.scheduleReconnect();
        }
    }
    async scheduleReconnect() {
        if (this.isShuttingDown || this.reconnectTimer) {
            return;
        }
        if (this.reconnectAttempt >= index_1.rabbitmqConfig.connectionRetryMax) {
            (0, logger_1.logError)(`RabbitMQ reconnection failed after ${index_1.rabbitmqConfig.connectionRetryMax} attempts`);
            return;
        }
        this.reconnectAttempt++;
        const delay = index_1.rabbitmqConfig.connectionRetryDelayMs * Math.pow(2, this.reconnectAttempt - 1);
        (0, logger_1.logInfo)(`Scheduling RabbitMQ reconnection attempt ${this.reconnectAttempt} in ${delay}ms`);
        this.reconnectTimer = setTimeout(async () => {
            this.reconnectTimer = null;
            try {
                await this.connect();
                (0, logger_1.logInfo)('RabbitMQ reconnected successfully');
            }
            catch (error) {
                (0, logger_1.logError)('RabbitMQ reconnection attempt failed', error);
                await this.scheduleReconnect();
            }
        }, delay);
    }
    waitForConnection() {
        return new Promise((resolve, reject) => {
            const checkInterval = setInterval(() => {
                if (this.channel) {
                    clearInterval(checkInterval);
                    resolve(this.channel);
                }
            }, 100);
            setTimeout(() => {
                clearInterval(checkInterval);
                reject(new errors_1.QueueError('Timeout waiting for RabbitMQ connection'));
            }, 30000);
        });
    }
}
function maskUrl(url) {
    try {
        const parsed = new URL(url);
        if (parsed.password) {
            parsed.password = '****';
        }
        return parsed.toString();
    }
    catch {
        return 'amqp://****';
    }
}
exports.rabbitMQConnection = new RabbitMQConnectionManager();
async function connectRabbitMQ() {
    return exports.rabbitMQConnection.connect();
}
async function disconnectRabbitMQ() {
    return exports.rabbitMQConnection.disconnect();
}
async function checkRabbitMQHealth() {
    return exports.rabbitMQConnection.isHealthy();
}
async function getRabbitMQChannel() {
    return exports.rabbitMQConnection.getChannel();
}
