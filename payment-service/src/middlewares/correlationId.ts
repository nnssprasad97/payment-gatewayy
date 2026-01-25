import { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { logger } from '../utils/logger';

export const correlationId = (req: Request, res: Response, next: NextFunction) => {
    const requestId = req.headers['x-request-id'] as string || uuidv4();

    // Attach to request for use in controllers
    (req as any).requestId = requestId;

    // Add to response headers
    res.setHeader('x-request-id', requestId);

    // Add to logger default metadata
    logger.defaultMeta = { ...logger.defaultMeta, requestId };

    next();
};
