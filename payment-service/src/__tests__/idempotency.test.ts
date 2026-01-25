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

describe('Idempotency Tests', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('should return cached response if idempotency key exists and not expired', async () => {
        const cachedResponse = { id: 'pay_cached', status: 'pending' };
        const futureDate = new Date(Date.now() + 1000 * 60 * 60); // 1 hour from now

        (query as jest.Mock).mockResolvedValueOnce({
            rows: [{
                key: 'test_key',
                response: cachedResponse,
                expires_at: futureDate
            }]
        });

        const res = await request(app)
            .post('/api/v1/payments')
            .set('Idempotency-Key', 'test_key')
            .send({
                order_id: 'order_123',
                amount: 1000,
                currency: 'INR',
                method: 'upi',
                vpa: 'test@upi'
            });

        expect(res.status).toBe(201);
        expect(res.body).toEqual(cachedResponse);
        expect(query).toHaveBeenCalledTimes(1); // Only idempotency check, no insert
    });

    it('should process request if idempotency key is expired', async () => {
        const pastDate = new Date(Date.now() - 1000 * 60 * 60); // 1 hour ago

        (query as jest.Mock).mockResolvedValueOnce({
            rows: [{
                key: 'expired_key',
                response: {},
                expires_at: pastDate
            }]
        }); // Idempotency check
        (query as jest.Mock).mockResolvedValueOnce({}); // Delete expired key
        (query as jest.Mock).mockResolvedValueOnce({}); // Insert payment
        (query as jest.Mock).mockResolvedValueOnce({}); // Store new idempotency

        const res = await request(app)
            .post('/api/v1/payments')
            .set('Idempotency-Key', 'expired_key')
            .send({
                order_id: 'order_456',
                amount: 2000,
                currency: 'INR',
                method: 'card'
            });

        expect(res.status).toBe(201);
        expect(query).toHaveBeenCalledWith(
            expect.stringContaining('DELETE FROM idempotency_keys'),
            expect.any(Array)
        );
    });

    it('should create new payment without idempotency key', async () => {
        (query as jest.Mock).mockResolvedValueOnce({}); // Insert payment

        const res = await request(app)
            .post('/api/v1/payments')
            .send({
                order_id: 'order_789',
                amount: 5000,
                currency: 'INR',
                method: 'upi',
                vpa: 'merchant@upi'
            });

        expect(res.status).toBe(201);
        expect(res.body.status).toBe('pending');
        expect(query).toHaveBeenCalledTimes(1); // Only insert, no idempotency
    });
});
