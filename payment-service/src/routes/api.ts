import { Router } from 'express';
import { authenticate } from '../middlewares/auth';
import { createPayment, capturePayment, createRefund, getRefund } from '../controllers/paymentController';
import { getWebhooks, retryWebhook, updateWebhookConfig, regenerateSecret } from '../controllers/webhookController';
import { getJobStatus } from '../controllers/testController';
import { validate } from '../middlewares/validate';
import { createPaymentSchema, capturePaymentSchema, createRefundSchema, updateWebhookConfigSchema } from '../utils/validationSchemas';

const router = Router();

// Test Endpoints (No Auth)
router.get('/test/jobs/status', getJobStatus);

// Authenticated Endpoints
router.post('/payments', authenticate, validate(createPaymentSchema), createPayment);
router.post('/payments/:paymentId/capture', authenticate, validate(capturePaymentSchema), capturePayment);
router.post('/payments/:paymentId/refunds', authenticate, validate(createRefundSchema), createRefund);
router.get('/refunds/:refundId', authenticate, getRefund);
router.get('/webhooks', authenticate, getWebhooks);
router.post('/webhooks/:webhookId/retry', authenticate, retryWebhook);
router.put('/merchants/webhook', authenticate, validate(updateWebhookConfigSchema), updateWebhookConfig);
router.post('/merchants/secret/regenerate', authenticate, regenerateSecret);

export default router;
