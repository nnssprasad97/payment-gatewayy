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

describe('Refund API', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('POST /api/v1/payments/:id/refunds', () => {
        it('should return 400 if payment is not in success state', async () => {
            (query as jest.Mock).mockResolvedValueOnce({
                rows: [{ id: 'pay_123', status: 'pending', amount: 1000 }]
            });

            const res = await request(app)
                .post('/api/v1/payments/pay_123/refunds')
                .send({ amount: 500 });

            expect(res.status).toBe(400);
            expect(res.body.error.code).toBe('BAD_REQUEST_ERROR');
        });

        it('should return 400 if refund amount exceeds available amount', async () => {
            (query as jest.Mock).mockResolvedValueOnce({
                rows: [{ id: 'pay_123', status: 'success', amount: 1000 }]
            }); // Payment fetch
            (query as jest.Mock).mockResolvedValueOnce({
                rows: [{ total: '800' }]
            }); // Total refunded

            const res = await request(app)
                .post('/api/v1/payments/pay_123/refunds')
                .send({ amount: 500 }); // 800 + 500 > 1000

            expect(res.status).toBe(400);
            expect(res.body.error.description).toContain('exceeds available amount');
        });

        it('should create refund successfully', async () => {
            (query as jest.Mock).mockResolvedValueOnce({
                rows: [{ id: 'pay_123', status: 'success', amount: 1000 }]
            });
            (query as jest.Mock).mockResolvedValueOnce({
                rows: [{ total: '0' }]
            });
            (query as jest.Mock).mockResolvedValueOnce({}); // Insert refund

            const res = await request(app)
                .post('/api/v1/payments/pay_123/refunds')
                .send({ amount: 500, reason: 'Customer request' });

            expect(res.status).toBe(201);
            expect(res.body.status).toBe('pending');
            expect(res.body.amount).toBe(500);
        });

        it('should handle partial refunds correctly', async () => {
            (query as jest.Mock).mockResolvedValueOnce({
                rows: [{ id: 'pay_123', status: 'success', amount: 1000 }]
            });
            (query as jest.Mock).mockResolvedValueOnce({
                rows: [{ total: '300' }]
            }); // Already refunded 300
            (query as jest.Mock).mockResolvedValueOnce({});

            const res = await request(app)
                .post('/api/v1/payments/pay_123/refunds')
                .send({ amount: 700 }); // Total = 1000, valid

            expect(res.status).toBe(201);
        });
    });

    describe('GET /api/v1/refunds/:id', () => {
        it('should return refund details', async () => {
            (query as jest.Mock).mockResolvedValueOnce({
                rows: [{
                    id: 'rfnd_123',
                    payment_id: 'pay_123',
                    amount: 500,
                    status: 'processed'
                }]
            });

            const res = await request(app).get('/api/v1/refunds/rfnd_123');

            expect(res.status).toBe(200);
            expect(res.body.id).toBe('rfnd_123');
        });

        it('should return 404 if refund not found', async () => {
            (query as jest.Mock).mockResolvedValueOnce({ rows: [] });

            const res = await request(app).get('/api/v1/refunds/rfnd_notfound');

            expect(res.status).toBe(404);
        });
    });
});
