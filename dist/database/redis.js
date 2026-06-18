"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getRedisClient = getRedisClient;
exports.connectRedis = connectRedis;
exports.disconnectRedis = disconnectRedis;
const ioredis_1 = __importDefault(require("ioredis"));
const index_1 = require("../config/index");
const logger_1 = require("../utils/logger");
let redisClient = null;
function getRedisClient() {
    if (!index_1.redisConfig.url) {
        return null;
    }
    if (!redisClient) {
        redisClient = new ioredis_1.default(index_1.redisConfig.url, {
            maxRetriesPerRequest: 3,
            lazyConnect: true,
        });
        redisClient.on('error', (error) => {
            (0, logger_1.logError)('Redis connection error', error);
        });
    }
    return redisClient;
}
async function connectRedis() {
    const client = getRedisClient();
    if (!client) {
        return false;
    }
    try {
        if (client.status === 'ready') {
            return true;
        }
        await client.connect();
        (0, logger_1.logInfo)('Redis connected');
        return true;
    }
    catch (error) {
        (0, logger_1.logWarn)('Redis unavailable, falling back to configured rate limit store', { error });
        return false;
    }
}
async function disconnectRedis() {
    if (redisClient) {
        await redisClient.quit();
        redisClient = null;
        (0, logger_1.logInfo)('Redis disconnected');
    }
}
