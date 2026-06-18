import { getRabbitMQChannel } from '@queue/connection';
import { publishMessage } from '@queue/producer';
import { logInfo, logWarn, logError } from '@utils/logger';
import { QueueError } from '@utils/errors';
import { allWorkQueues, dlqNames } from '../config/queue.config';
import type { BaseJob, JobStatusRecord } from '../types/job.types';

const jobRegistry = new Map<string, JobStatusRecord>();

function nowIso(): string {
  return new Date().toISOString();
}

export class JobService {
  trackJob(job: BaseJob, queueName: string, status: JobStatusRecord['status'] = 'pending'): void {
    const record: JobStatusRecord = {
      jobId: job.id,
      status,
      retryCount: job.retryCount,
      createdAt: job.timestamp,
      updatedAt: nowIso(),
      queueName,
      jobType: job.type,
      orderId: job.orderId,
      userId: job.userId,
    };
    jobRegistry.set(job.id, record);
  }

  updateJobStatus(
    jobId: string,
    status: JobStatusRecord['status'],
    updates: Partial<Pick<JobStatusRecord, 'retryCount' | 'lastError'>> = {},
  ): void {
    const existing = jobRegistry.get(jobId);
    if (!existing) {
      return;
    }

    jobRegistry.set(jobId, {
      ...existing,
      ...updates,
      status,
      updatedAt: nowIso(),
    });
  }

  getJobStatus(jobId: string): JobStatusRecord | null {
    return jobRegistry.get(jobId) ?? null;
  }

  async getFailedJobs(queueName?: string): Promise<{ total: number; jobs: BaseJob[] }> {
    const targetDlqs = queueName
      ? allWorkQueues.filter((q) => q.name === queueName).map((q) => q.dlqName)
      : [...dlqNames];

    const channel = await getRabbitMQChannel();
    const jobs: BaseJob[] = [];

    for (const dlq of targetDlqs) {
      let message = await channel.get(dlq, { noAck: false });

      while (message) {
        try {
          const parsed = JSON.parse(message.content.toString()) as { payload: BaseJob };
          jobs.push(parsed.payload);
          channel.nack(message, false, true);
        } catch {
          channel.nack(message, false, true);
        }
        message = await channel.get(dlq, { noAck: false });
      }
    }

    return { total: jobs.length, jobs };
  }

  async retryFailedJob(jobId: string): Promise<boolean> {
    const channel = await getRabbitMQChannel();

    for (const dlq of dlqNames) {
      let message = await channel.get(dlq, { noAck: false });

      while (message) {
        try {
          const envelope = JSON.parse(message.content.toString()) as {
            payload: BaseJob;
            metadata?: { correlationId?: string };
          };
          const job = envelope.payload;

          if (job.id === jobId) {
            const workQueue = allWorkQueues.find((q) => q.dlqName === dlq);
            if (!workQueue) {
              channel.nack(message, false, true);
              throw new QueueError(`No work queue found for DLQ ${dlq}`);
            }

            const resetJob: BaseJob = {
              ...job,
              retryCount: 0,
              timestamp: nowIso(),
            };

            channel.ack(message);

            await publishMessage(workQueue.name, resetJob, {
              correlationId: job.correlationId,
              messageId: job.id,
              retryCount: 0,
            });

            this.updateJobStatus(jobId, 'pending', { retryCount: 0, lastError: undefined });

            logInfo('Failed job requeued from DLQ', {
              jobId,
              queue: workQueue.name,
              jobType: job.type,
            });

            return true;
          }

          channel.nack(message, false, true);
        } catch (error) {
          if (message) {
            channel.nack(message, false, true);
          }
          throw error;
        }

        message = await channel.get(dlq, { noAck: false });
      }
    }

    logWarn('Job not found in any DLQ for retry', { jobId });
    return false;
  }

  async cleanupOldJobs(days: number): Promise<number> {
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    let removed = 0;
    const channel = await getRabbitMQChannel();

    for (const dlq of dlqNames) {
      let message = await channel.get(dlq, { noAck: false });

      while (message) {
        const timestamp = message.properties.timestamp
          ? message.properties.timestamp * 1000
          : Date.now();

        if (timestamp < cutoff) {
          channel.ack(message);
          removed++;
        } else {
          channel.nack(message, false, true);
        }

        message = await channel.get(dlq, { noAck: false });
      }
    }

    for (const [jobId, record] of jobRegistry.entries()) {
      if (new Date(record.createdAt).getTime() < cutoff) {
        jobRegistry.delete(jobId);
        removed++;
      }
    }

    logInfo('Old jobs cleaned up', { days, removed });
    return removed;
  }

  getRegistrySize(): number {
    return jobRegistry.size;
  }
}

export const jobService = new JobService();
