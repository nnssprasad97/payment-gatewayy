# Production Deployment Guide

## Prerequisites

- Docker & Docker Compose (v2.0+)
- PostgreSQL 14+
- Redis 7+
- Node.js 18+ (for local development)

## Environment Configuration

### Required Environment Variables

```bash
# Database
DB_HOST=production-postgres-host
DB_PORT=5432
DB_NAME=payment_gateway
DB_USER=payment_service
DB_PASSWORD=<secure-password>

# Redis
REDIS_HOST=production-redis-host
REDIS_PORT=6379
REDIS_PASSWORD=<redis-password>

# Application
NODE_ENV=production
PORT=8000

# Security
API_RATE_LIMIT_WINDOW_MS=900000  # 15 minutes
API_RATE_LIMIT_MAX=100           # per merchant

# OpenTelemetry (Optional - configure for your backend)
OTEL_EXPORTER_OTLP_ENDPOINT=https://your-otel-collector:4318
OTEL_SERVICE_NAME=payment-gateway
```

## Deployment Steps

### 1. Database Migration

Run migrations in order:

```bash
psql -h $DB_HOST -U $DB_USER -d $DB_NAME -f database/migrations/001_initial_schema.sql
psql -h $DB_HOST -U $DB_USER -d $DB_NAME -f database/migrations/002_webhooks.sql
psql -h $DB_HOST -U $DB_USER -d $DB_NAME -f database/migrations/003_audit_logs.sql
```

### 2. Build Docker Images

```bash
# Payment Service
cd payment-service
docker build -t payment-gateway/payment-service:latest .

# Worker Service
docker build -t payment-gateway/worker:latest -f Dockerfile.worker .

# Merchant Dashboard
cd ../merchant-dashboard
docker build -t payment-gateway/dashboard:latest .
```

### 3. Deploy with Docker Compose

```bash
docker-compose -f docker-compose.prod.yml up -d
```

### 4. Health Checks

```bash
# Payment Service
curl http://localhost:8000/health

# Expected: {"status":"ok"}

# Check job queue status
curl http://localhost:8000/api/v1/test/jobs/status

# Expected: {"pending":0,"processing":0,"completed":X,"failed":0,"worker_status":"running"}
```

## Monitoring & Observability

### Logs

All services use structured JSON logging via Winston:

```bash
# View payment service logs
docker logs -f payment-service

# View worker logs
docker logs -f payment-worker
```

### Audit Trail

Query audit logs for compliance:

```sql
-- Recent authentication failures
SELECT * FROM audit_logs 
WHERE action = 'auth.failed' 
ORDER BY created_at DESC 
LIMIT 100;

-- Payment operations by merchant
SELECT * FROM audit_logs 
WHERE merchant_id = 'merchant-uuid' 
  AND resource_type = 'payment'
ORDER BY created_at DESC;
```

### Metrics

OpenTelemetry metrics are exported to console by default. For production:

1. Set up an OpenTelemetry Collector
2. Configure `OTEL_EXPORTER_OTLP_ENDPOINT`
3. Metrics will automatically export to your backend (Prometheus, Datadog, etc.)

## Scaling

### Horizontal Scaling

```bash
# Scale payment service
docker-compose -f docker-compose.prod.yml up -d --scale payment-service=3

# Scale workers
docker-compose -f docker-compose.prod.yml up -d --scale payment-worker=5
```

### Database Connection Pool

Default pool size: 20 connections

Adjust in `src/config/db.ts`:
```typescript
max: 50, // Increase for high-traffic deployments
```

## Security Checklist

- [ ] Enable HTTPS/TLS for all services
- [ ] Rotate API keys regularly
- [ ] Set strong PostgreSQL and Redis passwords
- [ ] Enable firewall rules (only allow trusted IPs)
- [ ] Review audit logs daily
- [ ] Enable Redis authentication
- [ ] Use secrets management (AWS Secrets Manager, Vault)

## Backup & Recovery

### Database Backups

```bash
# Daily backup
pg_dump -h $DB_HOST -U $DB_USER $DB_NAME | gzip > backup-$(date +%Y%m%d).sql.gz

# Restore
gunzip -c backup-20240125.sql.gz | psql -h $DB_HOST -U $DB_USER $DB_NAME
```

### Redis Persistence

Configure Redis with AOF (Append-Only File):

```bash
# In redis.conf
appendonly yes
appendfsync everysec
```

## Troubleshooting

### High Memory Usage

Check connection pool leaks:

```sql
SELECT count(*) FROM pg_stat_activity WHERE datname = 'payment_gateway';
```

### Worker Jobs Stuck

```bash
# Check worker logs
docker logs payment-worker --tail 100

# Inspect queue
redis-cli -h $REDIS_HOST
> LLEN bull:payment-queue:wait
> LLEN bull:webhook-queue:wait
```

### Rate Limiting Issues

Check rate limit headers in API responses:
```
RateLimit-Limit: 100
RateLimit-Remaining: 45
RateLimit-Reset: 1234567890
```

## Performance Optimization

### Recommended Settings

```bash
# PostgreSQL (postgresql.conf)
max_connections = 200
shared_buffers = 2GB
effective_cache_size = 6GB
work_mem = 16MB

# Redis (redis.conf)
maxmemory 2gb
maxmemory-policy allkeys-lru
```

## Support & Maintenance

- Monitor error rates in audit logs
- Review webhook delivery success rates weekly
- Update dependencies monthly (`npm audit fix`)
- Review and archive old audit logs (>90 days)

## Rollback Procedure

1. Stop new services: `docker-compose down`
2. Restore database from backup
3. Deploy previous version
4. Verify health checks
5. Monitor error rates for 30 minutes
