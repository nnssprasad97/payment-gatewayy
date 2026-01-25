import Joi from 'joi';

export const createPaymentSchema = Joi.object({
    order_id: Joi.string().required(),
    amount: Joi.number().integer().positive().required(),
    currency: Joi.string().length(3).uppercase().required(),
    method: Joi.string().valid('upi', 'card').required(),
    vpa: Joi.when('method', {
        is: 'upi',
        then: Joi.string().required(), // Simple string check, could be email(). unknown
        otherwise: Joi.optional()
    })
});

export const capturePaymentSchema = Joi.object({
    amount: Joi.number().integer().positive().optional() // Optional for checks, but if present must be valid
});

export const createRefundSchema = Joi.object({
    amount: Joi.number().integer().positive().required(),
    reason: Joi.string().optional()
});

export const updateWebhookConfigSchema = Joi.object({
    url: Joi.string().uri().required()
});
