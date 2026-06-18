"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const job_service_1 = require("../services/job.service");
const job_types_1 = require("../types/job.types");
jest.mock('@queue/connection', () => ({
    getRabbitMQChannel: jest.fn(),
}));
jest.mock('@queue/producer', () => ({
    publishMessage: jest.fn(),
}));
jest.mock('@utils/logger', () => ({
    logInfo: jest.fn(),
    logWarn: jest.fn(),
    logError: jest.fn(),
}));
const connection_1 = require("../../../queue/connection");
const producer_1 = require("../../../queue/producer");
const mockGetChannel = connection_1.getRabbitMQChannel;
const mockPublishMessage = producer_1.publishMessage;
function createTestJob(overrides = {}) {
    return {
        id: 'job-123',
        type: job_types_1.OrderJobType.ORDER_CREATED,
        payload: { orderId: 'order-1', userId: 'user-1', items: [], totalAmount: 100 },
        timestamp: new Date().toISOString(),
        retryCount: 0,
        correlationId: 'corr-1',
        userId: 'user-1',
        orderId: 'order-1',
        ...overrides,
    };
}
describe('JobService', () => {
    let jobService;
    let mockChannel;
    beforeEach(() => {
        jest.clearAllMocks();
        jobService = new job_service_1.JobService();
        mockChannel = {
            get: jest.fn().mockResolvedValue(false),
            ack: jest.fn(),
            nack: jest.fn(),
        };
        mockGetChannel.mockResolvedValue(mockChannel);
        mockPublishMessage.mockResolvedValue(undefined);
    });
    describe('trackJob and getJobStatus', () => {
        it('tracks a new job and retrieves its status', () => {
            const job = createTestJob();
            jobService.trackJob(job, 'order_queue', 'pending');
            const status = jobService.getJobStatus(job.id);
            expect(status).toMatchObject({
                jobId: job.id,
                status: 'pending',
                retryCount: 0,
                queueName: 'order_queue',
                jobType: job_types_1.OrderJobType.ORDER_CREATED,
                orderId: 'order-1',
                userId: 'user-1',
            });
        });
        it('returns null for unknown job id', () => {
            expect(jobService.getJobStatus('unknown')).toBeNull();
        });
    });
    describe('updateJobStatus', () => {
        it('updates existing job status and retry count', () => {
            const job = createTestJob();
            jobService.trackJob(job, 'order_queue');
            jobService.updateJobStatus(job.id, 'failed', { retryCount: 2, lastError: 'timeout' });
            const status = jobService.getJobStatus(job.id);
            expect(status?.status).toBe('failed');
            expect(status?.retryCount).toBe(2);
            expect(status?.lastError).toBe('timeout');
        });
        it('ignores update for unknown job', () => {
            jobService.updateJobStatus('unknown', 'completed');
            expect(jobService.getJobStatus('unknown')).toBeNull();
        });
    });
    describe('getFailedJobs', () => {
        it('reads jobs from DLQ and returns parsed payloads', async () => {
            const job = createTestJob();
            const message = {
                content: Buffer.from(JSON.stringify({ payload: job })),
                properties: { timestamp: Math.floor(Date.now() / 1000) },
            };
            mockChannel.get
                .mockResolvedValueOnce(message)
                .mockResolvedValueOnce(false);
            const result = await jobService.getFailedJobs();
            expect(result.total).toBe(1);
            expect(result.jobs[0].id).toBe('job-123');
            expect(mockChannel.nack).toHaveBeenCalledWith(message, false, true);
        });
        it('returns empty result when DLQ has no messages', async () => {
            const result = await jobService.getFailedJobs();
            expect(result).toEqual({ total: 0, jobs: [] });
        });
    });
    describe('retryFailedJob', () => {
        it('requeues matching job from DLQ', async () => {
            const job = createTestJob();
            const message = {
                content: Buffer.from(JSON.stringify({ payload: job, metadata: { correlationId: 'corr-1' } })),
                properties: {},
            };
            mockChannel.get
                .mockResolvedValueOnce(message)
                .mockResolvedValue(false);
            const result = await jobService.retryFailedJob('job-123');
            expect(result).toBe(true);
            expect(mockChannel.ack).toHaveBeenCalledWith(message);
            expect(mockPublishMessage).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ id: 'job-123', retryCount: 0 }), expect.objectContaining({ correlationId: 'corr-1', retryCount: 0 }));
        });
        it('returns false when job is not found in any DLQ', async () => {
            const result = await jobService.retryFailedJob('missing-job');
            expect(result).toBe(false);
        });
    });
    describe('cleanupOldJobs', () => {
        it('removes old DLQ messages and registry entries', async () => {
            const oldTimestamp = Math.floor((Date.now() - 10 * 24 * 60 * 60 * 1000) / 1000);
            const message = {
                content: Buffer.from('{}'),
                properties: { timestamp: oldTimestamp },
            };
            mockChannel.get
                .mockResolvedValueOnce(message)
                .mockResolvedValue(false);
            const oldJob = createTestJob({
                id: 'old-job',
                timestamp: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
            });
            jobService.trackJob(oldJob, 'order_queue');
            const removed = await jobService.cleanupOldJobs(7);
            expect(removed).toBeGreaterThanOrEqual(1);
            expect(mockChannel.ack).toHaveBeenCalledWith(message);
            expect(jobService.getJobStatus('old-job')).toBeNull();
        });
    });
    describe('getRegistrySize', () => {
        it('returns number of tracked jobs', () => {
            const initialSize = jobService.getRegistrySize();
            jobService.trackJob(createTestJob({ id: 'registry-a' }), 'order_queue');
            jobService.trackJob(createTestJob({ id: 'registry-b' }), 'order_queue');
            expect(jobService.getRegistrySize()).toBe(initialSize + 2);
        });
    });
});
