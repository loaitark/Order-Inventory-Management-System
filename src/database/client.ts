import { PrismaClient } from '@prisma/client';
import { config } from '@config/index';
import { logInfo, logError, logDebug } from '@utils/logger';

const prismaClientSingleton = () => {
  return new PrismaClient({
    log: [
      { emit: 'event', level: 'query' },
      { emit: 'event', level: 'error' },
      { emit: 'event', level: 'warn' },
    ],
    datasources: {
      db: {
        url: config.DATABASE_URL,
      },
    },
  });
};

declare global {
  // eslint-disable-next-line no-var
  var prismaGlobal: undefined | ReturnType<typeof prismaClientSingleton>;
}

export const prisma = globalThis.prismaGlobal ?? prismaClientSingleton();

if (config.NODE_ENV !== 'production') {
  globalThis.prismaGlobal = prisma;
}

prisma.$on('query', (e) => {
  logDebug('Prisma query executed', {
    query: e.query,
    duration: `${e.duration}ms`,
  });
});

prisma.$on('error', (e) => {
  logError('Prisma error', e.message);
});

prisma.$on('warn', (e) => {
  logError('Prisma warning', e.message);
});

const MAX_RETRIES = 5;
const RETRY_DELAY_MS = 2000;


export async function connectDatabase(): Promise<void> {
  let attempt = 0;

  while (attempt < MAX_RETRIES) {
    try {
      await prisma.$connect();
      logInfo('Database connected successfully');
      return;
    } catch (error) {
      attempt++;
      logError(`Database connection attempt ${attempt}/${MAX_RETRIES} failed`, error);

      if (attempt >= MAX_RETRIES) {
        throw new Error(`Failed to connect to database after ${MAX_RETRIES} attempts`);
      }

      const delay = RETRY_DELAY_MS * Math.pow(2, attempt - 1);
      logInfo(`Retrying database connection in ${delay}ms...`);
      await sleep(delay);
    }
  }
}

export async function disconnectDatabase(): Promise<void> {
  try {
    await prisma.$disconnect();
    logInfo('Database disconnected successfully');
  } catch (error) {
    logError('Error disconnecting from database', error);
    throw error;
  }
}

export async function checkDatabaseHealth(): Promise<boolean> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch (error) {
    logError('Database health check failed', error);
    return false;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export default prisma;
