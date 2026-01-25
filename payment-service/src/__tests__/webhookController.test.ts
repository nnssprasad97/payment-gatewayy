import request from 'supertest';
import app from '../app';
import { query } from '../config/db';

jest.mock('../config/db', () => ({
    query: jest.fn(),
}));

jest.mock('bullmq', () => ({
    Queue: jest.fn().mockImplementation(() => ({
        add: jest.fn(),
    })),
}));

jest.mock('../config/redis', () => ({
    redisConnection: {},
    workerConnection: {}
}));

jest.mock('../middlewares/auth', () => ({
    authenticate: (req: any, res: any, next: any) => {
        req.merchant = { id: 'test-merchant-id' };
        next();
    }
}));

describe('Webhook API', () => {
    describe('PUT /api/v1/merchants/webhook', () => {
        it('should return 400 if url is missing', async () => {
            const res = await request(app).put('/api/v1/merchants/webhook').send({});
            expect(res.status).toBe(400);
            expect(res.body.error.code).toBe('VALIDATION_ERROR');
        });

        it('should update webhook url', async () => {
            (query as jest.Mock).mockResolvedValueOnce({});
            const res = await request(app).put('/api/v1/merchants/webhook').send({ url: 'https://test.com' });
            expect(res.status).toBe(200);
            expect(query).toHaveBeenCalledWith(
                expect.stringContaining('UPDATE merchants SET webhook_url'),
                ['https://test.com', 'test-merchant-id']
            );
        });
    });

    describe('POST /api/v1/webhooks/:id/retry', () => {
        it('should return 404 if log not found', async () => {
            (query as jest.Mock).mockResolvedValueOnce({ rows: [] });
            const res = await request(app).post('/api/v1/webhooks/log_123/retry');
            expect(res.status).toBe(404);
        });

        it('should schedule retry and update log', async () => {
            (query as jest.Mock).mockResolvedValueOnce({
                rows: [{ id: 'log_123', event: 'payment.success', payload: {} }]
            });
            (query as jest.Mock).mockResolvedValueOnce({}); // Update

            const res = await request(app).post('/api/v1/webhooks/log_123/retry');
            expect(res.status).toBe(200);
            expect(query).toHaveBeenCalledTimes(2);
        });
    });
});
