import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';
import { AppError } from '../utils/AppError';

export const errorHandler = (err: any, req: Request, res: Response, next: NextFunction) => {
    if (err instanceof AppError) {
        logger.warn(`Operational Error: ${err.message}`);
        return res.status(err.statusCode).json({
            error: {
                code: 'APP_ERROR',
                description: err.message
            }
        });
    }

    logger.error(`Unexpected Error:`, err);
    return res.status(500).json({
        error: {
            code: 'INTERNAL_SERVER_ERROR',
            description: 'Something went wrong'
        }
    });
};
