"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.prisma = void 0;
exports.connectDatabase = connectDatabase;
exports.disconnectDatabase = disconnectDatabase;
exports.checkDatabaseHealth = checkDatabaseHealth;
const client_1 = require("@prisma/client");
const index_1 = require("../config/index");
const logger_1 = require("../utils/logger");
const prismaClientSingleton = () => {
    return new client_1.PrismaClient({
        log: [
            { emit: 'event', level: 'query' },
            { emit: 'event', level: 'error' },
            { emit: 'event', level: 'warn' },
        ],
        datasources: {
            db: {
                url: index_1.config.DATABASE_URL,
            },
        },
    });
};
exports.prisma = globalThis.prismaGlobal ?? prismaClientSingleton();
if (index_1.config.NODE_ENV !== 'production') {
    globalThis.prismaGlobal = exports.prisma;
}
exports.prisma.$on('query', (e) => {
    (0, logger_1.logDebug)('Prisma query executed', {
        query: e.query,
        duration: `${e.duration}ms`,
    });
});
exports.prisma.$on('error', (e) => {
    (0, logger_1.logError)('Prisma error', e.message);
});
exports.prisma.$on('warn', (e) => {
    (0, logger_1.logError)('Prisma warning', e.message);
});
const MAX_RETRIES = 5;
const RETRY_DELAY_MS = 2000;
async function connectDatabase() {
    let attempt = 0;
    while (attempt < MAX_RETRIES) {
        try {
            await exports.prisma.$connect();
            (0, logger_1.logInfo)('Database connected successfully');
            return;
        }
        catch (error) {
            attempt++;
            (0, logger_1.logError)(`Database connection attempt ${attempt}/${MAX_RETRIES} failed`, error);
            if (attempt >= MAX_RETRIES) {
                throw new Error(`Failed to connect to database after ${MAX_RETRIES} attempts`);
            }
            const delay = RETRY_DELAY_MS * Math.pow(2, attempt - 1);
            (0, logger_1.logInfo)(`Retrying database connection in ${delay}ms...`);
            await sleep(delay);
        }
    }
}
async function disconnectDatabase() {
    try {
        await exports.prisma.$disconnect();
        (0, logger_1.logInfo)('Database disconnected successfully');
    }
    catch (error) {
        (0, logger_1.logError)('Error disconnecting from database', error);
        throw error;
    }
}
async function checkDatabaseHealth() {
    try {
        await exports.prisma.$queryRaw `SELECT 1`;
        return true;
    }
    catch (error) {
        (0, logger_1.logError)('Database health check failed', error);
        return false;
    }
}
function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}
exports.default = exports.prisma;
