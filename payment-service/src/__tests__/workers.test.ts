import { processPayment } from '../jobs/processPayment';
import { deliverWebhook } from '../jobs/deliverWebhook';
import { query } from '../config/db';
import axios from 'axios';

jest.mock('../config/db', () => ({
    query: jest.fn(),
}));

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

jest.mock('bullmq', () => ({
    Queue: jest.fn().mockImplementation(() => ({
        add: jest.fn(),
    })),
}));

jest.mock('../config/redis', () => ({
    redisConnection: {},
    workerConnection: {}
}));

describe('Process Payment Job', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        process.env.TEST_MODE = 'true';
        process.env.TEST_PAYMENT_SUCCESS = 'true';
    });

    it('should process payment successfully', async () => {
        const mockJob = {
            data: { paymentId: 'pay_123' }
        } as any;

        (query as jest.Mock).mockResolvedValueOnce({
            rows: [{
                id: 'pay_123',
                merchant_id: 'merchant_1',
                method: 'upi',
                status: 'pending'
            }]
        }); // Fetch payment
        (query as jest.Mock).mockResolvedValueOnce({}); // Update status

        await processPayment(mockJob);

        expect(query).toHaveBeenCalledWith(
            expect.stringContaining('UPDATE payments'),
            expect.arrayContaining(['success'])
        );
    });

    it('should handle payment failure', async () => {
        process.env.TEST_PAYMENT_SUCCESS = 'false';

        const mockJob = {
            data: { paymentId: 'pay_456' }
        } as any;

        (query as jest.Mock).mockResolvedValueOnce({
            rows: [{
                id: 'pay_456',
                merchant_id: 'merchant_1',
                method: 'card'
            }]
        });
        (query as jest.Mock).mockResolvedValueOnce({});

        await processPayment(mockJob);

        expect(query).toHaveBeenCalledWith(
            expect.stringContaining('UPDATE payments'),
            expect.arrayContaining(['failed'])
        );
    });
});

describe('Deliver Webhook Job', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('should skip delivery if webhook URL is null', async () => {
        const mockJob = {
            data: {
                merchantId: 'merchant_1',
                event: 'payment.success',
                payload: {},
                attempt: 1
            }
        } as any;

        (query as jest.Mock).mockResolvedValueOnce({
            rows: [{ webhook_url: null }]
        });

        await deliverWebhook(mockJob);

        expect(query).toHaveBeenCalledTimes(1); // Only merchant fetch
        expect(mockedAxios.post).not.toHaveBeenCalled();
    });

    it('should deliver webhook successfully', async () => {
        const mockJob = {
            data: {
                merchantId: 'merchant_1',
                event: 'payment.success',
                payload: { event: 'payment.success' },
                attempt: 1
            }
        } as any;

        (query as jest.Mock).mockResolvedValueOnce({
            rows: [{
                webhook_url: 'https://merchant.com/webhook',
                webhook_secret: 'secret_123'
            }]
        }); // Fetch merchant
        (query as jest.Mock).mockResolvedValueOnce({
            rows: [{ id: 'log_1' }]
        }); // Create log
        (query as jest.Mock).mockResolvedValueOnce({}); // Update log

        mockedAxios.post.mockResolvedValueOnce({
            status: 200,
            data: 'OK'
        } as any);

        await deliverWebhook(mockJob);

        expect(mockedAxios.post).toHaveBeenCalledWith(
            'https://merchant.com/webhook',
            expect.any(Object),
            expect.objectContaining({
                headers: expect.objectContaining({
                    'X-Webhook-Signature': expect.any(String)
                })
            })
        );
    });
});
