# Payment Gateway Async Processing

This is a production-grade payment gateway system built with microservices architecture, featuring comprehensive security, observability, and compliance capabilities.

## 🌟 Features

### Core Payment Processing
- ✅ Payment creation with multiple methods (UPI, Card)
- ✅ Payment capture workflow
- ✅ Refund processing with partial refund support
- ✅ Idempotency keys (24-hour cache, merchant-scoped)
- ✅ Asynchronous job processing with BullMQ
- ✅ Webhook delivery with HMAC signature verification

### Enterprise Security
- ✅ Database-backed API key authentication
- ✅ Per-merchant rate limiting (100 req/15min)
- ✅ Global IP-based rate limiting (500 req/15min)
- ✅ Request correlation IDs for tracing
- ✅ HMAC-SHA256 webhook signatures
- ✅ Helmet security headers
- ✅ CORS protection

### Reliability & Scale
- ✅ PostgreSQL connection pooling (max 20 connections)
- ✅ Graceful shutdown with job draining
- ✅ Webhook retry with exponential backoff (5 attempts)
- ✅ Health check endpoints
- ✅ Database transaction support

### Observability
- ✅ OpenTelemetry distributed tracing
- ✅ Structured JSON logging (Winston)
- ✅ Comprehensive audit logging
- ✅ Request/response tracking
- ✅ Error monitoring

### Compliance & Audit
- ✅ `audit_logs` table for all operations
- ✅ Authentication event tracking
- ✅ Payment operation logging
- ✅ IP address and user agent tracking
- ✅ SOC2/PCI-DSS compliance foundation

### Developer Experience
- ✅ Comprehensive error codes
- ✅ Joi input validation
- ✅ Centralized error handling
- ✅ TypeScript type safety
- ✅ Jest test suite (21+ tests)
- ✅ Production deployment guide

## Architecture

## Project Structure

```text
payment-gateway-async-processing/
├── payment-service/        # Node.js/Express API & Worker
│   ├── src/
│   ├── Dockerfile
│   ├── Dockerfile.worker
│   └── package.json
├── sdk-service/            # React Checkout Widget
│   ├── src/
│   ├── webpack.config.js
│   └── package.json
├── merchant-dashboard/     # React Merchant Dashboard
│   ├── public/
│   ├── src/
│   └── package.json
├── database/               # Database initialization
│   └── init.sql
├── docker-compose.yml
└── README.md
```

## Service Details

| Service      | Container Name   | Port (Host:Internal) | Description                                                       |
| :----------- | :--------------- | :------------------- | :---------------------------------------------------------------- |
| **postgres** | `payment_db`     | `5432:5432`          | PostgreSQL database for storing transactions and user data.       |
| **redis**    | `redis_gateway`  | `6379:6379`          | Redis instance for job queues (BullMQ) and caching.               |
| **api**      | `payment_api`    | `8000:8000`          | Main backend API service.                                         |
| **worker**   | `gateway_worker` | N/A                  | Background worker for processing async payment jobs and webhooks. |
| **checkout** | `checkout_cdn`   | `3001:3001`          | Serves the checkout widget static files.                          |

## Environment Variables

These variables are configured in `docker-compose.yml` for the `api` and `worker` services.

| Variable                       | Default Value        | Description                                                      |
| :----------------------------- | :------------------- | :--------------------------------------------------------------- |
| `NODE_ENV`                     | `development`        | Environment mode (development/production).                       |
| `PORT`                         | `8000`               | Port the API server listens on.                                  |
| `DATABASE_URL`                 | `postgresql://...`   | Connection string for PostgreSQL.                                |
| `REDIS_URL`                    | `redis://redis:6379` | Connection string for Redis.                                     |
| `TEST_MODE`                    | `"true"`             | Enables specific behaviors for testing (e.g., simulated delays). |
| `WEBHOOK_RETRY_INTERVALS_TEST` | `"true"`             | Uses shorter retry intervals for easier testing of webhooks.     |

## API Reference

Base URL: `http://localhost:8000/api/v1`

### Authentication

All API requests must include the following headers:

- `x-api-key`: Your API Key
- `x-api-secret`: Your API Secret

### Idempotency

To prevent duplicate operations, include the `Idempotency-Key` header with a unique string in your `POST` requests.
- **Scope**: Keys are scoped to the merchant and the specific key value.
- **Behavior**: 
    - If the key exists and is non-expired (24 hours), the cached response is returned without re-processing.
    - If the key is new, the request is processed and the response is cached.

### Testing

#### Job Queue Status

`GET /test/jobs/status`

Returns the current state of the background job queues. No authentication required.

**Response:**

```json
{
  "pending": 5,
  "processing": 2,
  "completed": 100,
  "failed": 0,
  "worker_status": "running"
}
```

### Payments

#### Create Payment

`POST /payments`

Creates a new payment intent.

**Request Body:**

```json
{
  "amount": 1000,
  "currency": "INR",
  "method": "card", // or "upi"
  "order_id": "order_12345",
  "vpa": "test@upi" // required if method is "upi"
}
```

**Response:**

```json
{
  "id": "pay_12345...",
  "status": "pending",
  ...
}
```

#### Capture Payment

`POST /payments/:id/capture`

Captures a successful payment.

**Response:**

```json
{
  "id": "pay_12345...",
  "captured": true,
  ...
}
```

### Refunds

#### Create Refund

`POST /payments/:id/refunds`

Initiates a refund for a payment.

**Request Body:**

```json
{
  "amount": 500,
  "reason": "Customer request"
}
```

#### Get Refund

`GET /refunds/:id`

Retrieves refund details.

### Webhooks

#### List Webhooks

`GET /webhooks`

Returns a list of recent webhooks.

#### Retry Webhook

`POST /webhooks/:id/retry`

Retries a failed webhook delivery.
