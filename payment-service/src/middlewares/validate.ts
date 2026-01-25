import { Request, Response, NextFunction } from 'express';
import { Schema } from 'joi';
import { logger } from '../utils/logger';

export const validate = (schema: Schema) => {
    return (req: Request, res: Response, next: NextFunction) => {
        const { error } = schema.validate(req.body, { abortEarly: false });
        if (error) {
            const errorMessage = error.details.map((detail) => detail.message).join(', ');
            logger.warn(`Validation Error: ${errorMessage}`);
            return res.status(400).json({
                error: {
                    code: 'VALIDATION_ERROR',
                    description: errorMessage
                }
            });
        }
        next();
    };
};
