// Copyright 2024 Payment Gateway
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import router from './routes/api';
import { errorHandler } from './middlewares/errorHandler';
import { correlationId } from './middlewares/correlationId';

const app = express();

// Rate Limiting
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // Limit each IP to 100 requests per windowMs
    message: { error: { code: 'RATE_LIMIT_EXCEEDED', description: 'Too many requests' } }
});

app.use(helmet());
app.use(cors());
app.use(correlationId);
app.use(limiter);
app.use(express.json());

app.use('/api/v1', router);

// Health check
app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.use(errorHandler);

export default app;
