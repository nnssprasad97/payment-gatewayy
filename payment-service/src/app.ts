// Copyright 2024 Payment Gateway
import express, { Request, Response } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import router from './routes/api';
import { errorHandler } from './middlewares/errorHandler';
import { correlationId } from './middlewares/correlationId';
import { logger } from './utils/logger';

const app = express();

// Global rate limiting (basic protection)
const globalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 500, // Higher limit for global
    message: { error: { code: 'RATE_LIMIT_EXCEEDED', description: 'Too many requests from this IP' } }
});

// Per-merchant rate limiting
const merchantLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // 100 requests per merchant per 15 minutes
    keyGenerator: (req: express.Request) => {
        // Use API key as identifier for merchant-specific limits
        const apiKey = req.headers['x-api-key'] as string;
        return apiKey || req.ip || 'anonymous';
    },
    skip: (req: express.Request) => {
        // Skip for unauthenticated endpoints (health check, etc.)
        return req.path === '/health' || req.path.startsWith('/test/');
    },
    handler: (req: express.Request, res: express.Response) => {
        logger.warn(`Rate limit exceeded for API key: ${req.headers['x-api-key']}`);
        res.status(429).json({
            error: {
                code: 'RATE_LIMIT_EXCEEDED',
                description: 'Merchant rate limit exceeded. Please try again later.'
            }
        });
    },
    standardHeaders: true, // Return rate limit info in headers
    legacyHeaders: false
});

app.use(helmet());
app.use(cors());
app.use(correlationId);
app.use(globalLimiter);
app.use(express.json());

app.use('/api/v1', merchantLimiter, router);

// Health check
app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.use(errorHandler);

export default app;
