"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.jobService = exports.JobService = void 0;
const connection_1 = require("../../../queue/connection");
const producer_1 = require("../../../queue/producer");
const logger_1 = require("../../../utils/logger");
const errors_1 = require("../../../utils/errors");
const queue_config_1 = require("../config/queue.config");
const jobRegistry = new Map();
function nowIso() {
    return new Date().toISOString();
}
class JobService {
    trackJob(job, queueName, status = 'pending') {
        const record = {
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
    updateJobStatus(jobId, status, updates = {}) {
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
    getJobStatus(jobId) {
        return jobRegistry.get(jobId) ?? null;
    }
    async getFailedJobs(queueName) {
        const targetDlqs = queueName
            ? queue_config_1.allWorkQueues.filter((q) => q.name === queueName).map((q) => q.dlqName)
            : [...queue_config_1.dlqNames];
        const channel = await (0, connection_1.getRabbitMQChannel)();
        const jobs = [];
        for (const dlq of targetDlqs) {
            let message = await channel.get(dlq, { noAck: false });
            while (message) {
                try {
                    const parsed = JSON.parse(message.content.toString());
                    jobs.push(parsed.payload);
                    channel.nack(message, false, true);
                }
                catch {
                    channel.nack(message, false, true);
                }
                message = await channel.get(dlq, { noAck: false });
            }
        }
        return { total: jobs.length, jobs };
    }
    async retryFailedJob(jobId) {
        const channel = await (0, connection_1.getRabbitMQChannel)();
        for (const dlq of queue_config_1.dlqNames) {
            let message = await channel.get(dlq, { noAck: false });
            while (message) {
                try {
                    const envelope = JSON.parse(message.content.toString());
                    const job = envelope.payload;
                    if (job.id === jobId) {
                        const workQueue = queue_config_1.allWorkQueues.find((q) => q.dlqName === dlq);
                        if (!workQueue) {
                            channel.nack(message, false, true);
                            throw new errors_1.QueueError(`No work queue found for DLQ ${dlq}`);
                        }
                        const resetJob = {
                            ...job,
                            retryCount: 0,
                            timestamp: nowIso(),
                        };
                        channel.ack(message);
                        await (0, producer_1.publishMessage)(workQueue.name, resetJob, {
                            correlationId: job.correlationId,
                            messageId: job.id,
                            retryCount: 0,
                        });
                        this.updateJobStatus(jobId, 'pending', { retryCount: 0, lastError: undefined });
                        (0, logger_1.logInfo)('Failed job requeued from DLQ', {
                            jobId,
                            queue: workQueue.name,
                            jobType: job.type,
                        });
                        return true;
                    }
                    channel.nack(message, false, true);
                }
                catch (error) {
                    if (message) {
                        channel.nack(message, false, true);
                    }
                    throw error;
                }
                message = await channel.get(dlq, { noAck: false });
            }
        }
        (0, logger_1.logWarn)('Job not found in any DLQ for retry', { jobId });
        return false;
    }
    async cleanupOldJobs(days) {
        const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
        let removed = 0;
        const channel = await (0, connection_1.getRabbitMQChannel)();
        for (const dlq of queue_config_1.dlqNames) {
            let message = await channel.get(dlq, { noAck: false });
            while (message) {
                const timestamp = message.properties.timestamp
                    ? message.properties.timestamp * 1000
                    : Date.now();
                if (timestamp < cutoff) {
                    channel.ack(message);
                    removed++;
                }
                else {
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
        (0, logger_1.logInfo)('Old jobs cleaned up', { days, removed });
        return removed;
    }
    getRegistrySize() {
        return jobRegistry.size;
    }
}
exports.JobService = JobService;
exports.jobService = new JobService();
