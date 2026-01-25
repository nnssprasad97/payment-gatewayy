import { Worker } from 'bullmq';
import { workerConnection } from './config/redis';
import { processPayment } from './jobs/processPayment';
import { deliverWebhook } from './jobs/deliverWebhook';
import { processRefund } from './jobs/processRefund';
import { logger } from './utils/logger';

const paymentWorker = new Worker('payment-queue', processPayment, { connection: workerConnection });
const webhookWorker = new Worker('webhook-queue', deliverWebhook, { connection: workerConnection });
const refundWorker = new Worker('refund-queue', processRefund, { connection: workerConnection });

paymentWorker.on('completed', (job) => logger.info(`Payment job ${job.id} completed`));
paymentWorker.on('failed', (job, err) => logger.error(`Payment job ${job?.id} failed:`, err));

webhookWorker.on('completed', (job) => logger.info(`Webhook job ${job.id} completed`));
webhookWorker.on('failed', (job, err) => logger.error(`Webhook job ${job?.id} failed:`, err));

refundWorker.on('completed', (job) => logger.info(`Refund job ${job.id} completed`));
refundWorker.on('failed', (job, err) => logger.error(`Refund job ${job?.id} failed:`, err));

logger.info('Workers started');

// Graceful shutdown
const shutdownGracefully = async (signal: string) => {
    logger.info(`Received ${signal}, shutting down gracefully...`);

    try {
        await Promise.all([
            paymentWorker.close(),
            webhookWorker.close(),
            refundWorker.close()
        ]);

        logger.info('All workers closed successfully');
        process.exit(0);
    } catch (error) {
        logger.error('Error during shutdown:', error);
        process.exit(1);
    }
};

process.on('SIGTERM', () => shutdownGracefully('SIGTERM'));
process.on('SIGINT', () => shutdownGracefully('SIGINT'));
