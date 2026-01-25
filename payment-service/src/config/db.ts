import { Pool } from 'pg';
import { logger } from '../utils/logger';

// Create connection pool with production-ready configuration
export const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'payment_gateway',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  max: 20, // Maximum pool size
  idleTimeoutMillis: 30000, // Close idle clients after 30 seconds
  connectionTimeoutMillis: 2000, // Return error after 2 seconds if no connection available
});

// Connection pool event handlers
pool.on('connect', () => {
  logger.info('Database connection established');
});

pool.on('error', (err) => {
  logger.error('Unexpected database error:', err);
  process.exit(-1);
});

// Graceful shutdown
export const closePool = async () => {
  await pool.end();
  logger.info('Database pool closed');
};

// Query wrapper for easy migration
export const query = (text: string, params?: any[]) => pool.query(text, params);
