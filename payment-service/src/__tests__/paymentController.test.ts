import request from 'supertest';
import app from '../app';
import { query } from '../config/db';

// Mocks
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

describe('POST /api/v1/payments', () => {
    it('should return 400 if validation fails', async () => {
        const res = await request(app).post('/api/v1/payments').send({});
        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 201 and create payment on success', async () => {
        (query as jest.Mock).mockResolvedValueOnce({ rows: [] }); // Idempotency check
        (query as jest.Mock).mockResolvedValueOnce({ rows: [] }); // Insert Payload
        // Actually insert doesn't return rows usually in my code, or it does? 
        // The code does `await query('INSERT ...')`.

        const res = await request(app).post('/api/v1/payments')
            .set('Idempotency-Key', 'test_key_123')
            .send({
                order_id: 'order_123',
                amount: 1000,
                currency: 'INR',
                method: 'card'
            });

        expect(res.status).toBe(201);
        expect(res.body.status).toBe('pending');
        expect(query).toHaveBeenCalledTimes(3); // Idempotency Check, Insert, Idempotency Store (if key)
        // Wait, with no key: Idempotency Check (returns null?), Insert.
        // My code: `if (idempotencyKey) ...`
        // So with no key, just Insert.
        // Wait, the id generation uses uuid.
    });
});

describe('POST /api/v1/payments/:id/capture', () => {
    it('should return 404 if payment not found', async () => {
        (query as jest.Mock).mockResolvedValueOnce({ rows: [] });
        const res = await request(app).post('/api/v1/payments/pay_123/capture').send({ amount: 100 });
        expect(res.status).toBe(404);
    });

    it('should return 200 on success', async () => {
        (query as jest.Mock).mockResolvedValueOnce({
            rows: [{ id: 'pay_123', status: 'success', amount: 1000, captured: false }]
        });
        (query as jest.Mock).mockResolvedValueOnce({}); // Update

        const res = await request(app).post('/api/v1/payments/pay_123/capture').send({ amount: 1000 });
        expect(res.status).toBe(200);
        expect(res.body.captured).toBe(true);
    });
});
