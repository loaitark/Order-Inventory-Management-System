import amqp, { Channel, ChannelModel } from 'amqplib';
import { rabbitmqConfig } from '@config/index';
import { logInfo, logError, logWarn } from '@utils/logger';
import { QueueError } from '@utils/errors';

type AmqpConnection = ChannelModel;
type AmqpChannel = Channel;

class RabbitMQConnectionManager {
  private connection: AmqpConnection | null = null;
  private channel: AmqpChannel | null = null;
  private isConnecting = false;
  private isShuttingDown = false;
  private reconnectAttempt = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;


  async connect(): Promise<AmqpChannel> {
    if (this.channel && this.connection) {
      return this.channel;
    }

    if (this.isConnecting) {
      return this.waitForConnection();
    }

    this.isConnecting = true;

    try {
      logInfo('Connecting to RabbitMQ...', { url: maskUrl(rabbitmqConfig.url) });

      const conn = await amqp.connect(rabbitmqConfig.url, {
        heartbeat: 60,
      });

      this.connection = conn;
      this.reconnectAttempt = 0;

      conn.on('error', (err) => {
        logError('RabbitMQ connection error', err);
        if (!this.isShuttingDown) {
          this.handleDisconnect();
        }
      });

      conn.on('close', () => {
        logWarn('RabbitMQ connection closed');
        if (!this.isShuttingDown) {
          this.handleDisconnect();
        }
      });

      const ch = await conn.createChannel();
      await ch.prefetch(rabbitmqConfig.prefetchCount);

      ch.on('error', (err) => {
        logError('RabbitMQ channel error', err);
      });

      ch.on('close', () => {
        logWarn('RabbitMQ channel closed');
        this.channel = null;
      });

      this.channel = ch;
      logInfo('RabbitMQ connected successfully');

      return ch;
    } catch (error) {
      logError('Failed to connect to RabbitMQ', error);
      this.isConnecting = false;
      await this.scheduleReconnect();
      throw new QueueError('Failed to connect to RabbitMQ', error);
    } finally {
      this.isConnecting = false;
    }
  }

  
  async getChannel(): Promise<AmqpChannel> {
    if (this.channel) {
      return this.channel;
    }
    return this.connect();
  }

  async recreateChannel(): Promise<AmqpChannel> {
    if (this.channel) {
      try {
        await this.channel.close();
      } catch {
        // Channel may already be closed after a broker error
      }
      this.channel = null;
    }

    if (!this.connection) {
      return this.connect();
    }

    const ch = await this.connection.createChannel();
    await ch.prefetch(rabbitmqConfig.prefetchCount);

    ch.on('error', (err) => {
      logError('RabbitMQ channel error', err);
    });

    ch.on('close', () => {
      logWarn('RabbitMQ channel closed');
      this.channel = null;
    });

    this.channel = ch;
    return ch;
  }

  
  async isHealthy(): Promise<boolean> {
    try {
      if (!this.connection || !this.channel) {
        return false;
      }
      return true;
    } catch {
      return false;
    }
  }

  
  async disconnect(): Promise<void> {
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
      logInfo('RabbitMQ disconnected successfully');
    } catch (error) {
      logError('Error disconnecting from RabbitMQ', error);
    }
  }

  private handleDisconnect(): void {
    this.connection = null;
    this.channel = null;

    if (!this.isShuttingDown) {
      void this.scheduleReconnect();
    }
  }


  private async scheduleReconnect(): Promise<void> {
    if (this.isShuttingDown || this.reconnectTimer) {
      return;
    }

    if (this.reconnectAttempt >= rabbitmqConfig.connectionRetryMax) {
      logError(`RabbitMQ reconnection failed after ${rabbitmqConfig.connectionRetryMax} attempts`);
      return;
    }

    this.reconnectAttempt++;
    const delay = rabbitmqConfig.connectionRetryDelayMs * Math.pow(2, this.reconnectAttempt - 1);

    logInfo(`Scheduling RabbitMQ reconnection attempt ${this.reconnectAttempt} in ${delay}ms`);

    this.reconnectTimer = setTimeout(async () => {
      this.reconnectTimer = null;
      try {
        await this.connect();
        logInfo('RabbitMQ reconnected successfully');
      } catch (error) {
        logError('RabbitMQ reconnection attempt failed', error);
        await this.scheduleReconnect();
      }
    }, delay);
  }

  private waitForConnection(): Promise<AmqpChannel> {
    return new Promise((resolve, reject) => {
      const checkInterval = setInterval(() => {
        if (this.channel) {
          clearInterval(checkInterval);
          resolve(this.channel);
        }
      }, 100);

      setTimeout(() => {
        clearInterval(checkInterval);
        reject(new QueueError('Timeout waiting for RabbitMQ connection'));
      }, 30_000);
    });
  }
}

function maskUrl(url: string): string {
  try {
    const parsed = new URL(url);
    if (parsed.password) {
      parsed.password = '****';
    }
    return parsed.toString();
  } catch {
    return 'amqp://****';
  }
}

export const rabbitMQConnection = new RabbitMQConnectionManager();

export async function connectRabbitMQ(): Promise<Channel> {
  return rabbitMQConnection.connect();
}

export async function disconnectRabbitMQ(): Promise<void> {
  return rabbitMQConnection.disconnect();
}

export async function checkRabbitMQHealth(): Promise<boolean> {
  return rabbitMQConnection.isHealthy();
}

export async function getRabbitMQChannel(): Promise<Channel> {
  return rabbitMQConnection.getChannel();
}
