import { Request } from 'express';
import { query } from '../config/db';
import { logger } from './logger';

export interface AuditLogData {
    merchantId?: string;
    action: string;
    resourceType: 'payment' | 'refund' | 'auth' | 'webhook' | 'config';
    resourceId?: string;
    details?: any;
    status: 'success' | 'failed' | 'error';
    errorMessage?: string;
}

export const auditLog = async (req: Request | any, data: AuditLogData) => {
    try {
        const ipAddress = req.ip || req.connection?.remoteAddress || null;
        const userAgent = req.headers?.['user-agent'] || null;
        const requestId = (req as any).requestId || null;

        await query(
            `
      INSERT INTO audit_logs 
        (merchant_id, action, resource_type, resource_id, details, ip_address, user_agent, request_id, status, error_message)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      `,
            [
                data.merchantId || null,
                data.action,
                data.resourceType,
                data.resourceId || null,
                JSON.stringify(data.details || {}),
                ipAddress,
                userAgent,
                requestId,
                data.status,
                data.errorMessage || null
            ]
        );

        logger.info('Audit log created', {
            action: data.action,
            resourceType: data.resourceType,
            resourceId: data.resourceId,
            status: data.status
        });
    } catch (error) {
        // Never fail the main operation due to audit logging
        logger.error('Failed to create audit log:', error);
    }
};
