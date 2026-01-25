// Copyright 2024 Payment Gateway
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import router from './routes/api';
import { errorHandler } from './middlewares/errorHandler';

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json());

app.use('/api/v1', router);

// Health check
app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.use(errorHandler);

export default app;
