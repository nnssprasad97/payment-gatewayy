import { Request, Response, NextFunction } from 'express';
import { query } from '../config/db';
import { logger } from '../utils/logger';

export interface AuthRequest extends Request {
  merchant: any;
}

export const authenticate = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const apiKey = req.headers['x-api-key'] as string;
    const apiSecret = req.headers['x-api-secret'] as string;

    if (!apiKey || !apiSecret) {
      logger.warn('Authentication failed: Missing credentials');
      return res.status(401).json({
        error: {
          code: 'AUTHENTICATION_ERROR',
          description: 'Missing API credentials'
        }
      });
    }

    // Validate against database
    const result = await query(
      'SELECT * FROM merchants WHERE api_key = $1 AND api_secret = $2',
      [apiKey, apiSecret]
    );

    if (result.rows.length === 0) {
      logger.warn(`Authentication failed: Invalid credentials for key ${apiKey}`);
      return res.status(401).json({
        error: {
          code: 'AUTHENTICATION_ERROR',
          description: 'Invalid API credentials'
        }
      });
    }

    (req as AuthRequest).merchant = result.rows[0];
    next();
  } catch (error) {
    logger.error('Authentication error:', error);
    return res.status(500).json({
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        description: 'Authentication failed'
      }
    });
  }
};
