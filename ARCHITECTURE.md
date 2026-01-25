# Architecture

## Async Payment Processing Flow

```mermaid
sequenceDiagram
    participant Merchant
    participant API
    participant DB
    participant Redis
    participant Worker
    participant WebhookReceiver

    Merchant->>API: POST /payments (with idempotency key)
    API->>DB: Check Idempotency
    API->>DB: Create Payment (Pending)
    API->>Redis: Enqueue 'process-payment'
    API->>Merchant: 201 Created (Pending)
    
    Worker->>Redis: Pop 'process-payment'
    Worker->>DB: Fetch Payment
    Worker->>Worker: Simulate Processing (Delay/Random)
    Worker->>DB: Update Payment Status (Success/Failed)
    Worker->>Redis: Enqueue 'deliver-webhook'
    
    Worker->>Redis: Pop 'deliver-webhook'
    Worker->>DB: Fetch Merchant Secret
    Worker->>Worker: Generate HMAC Signature
    Worker->>WebhookReceiver: POST /webhook (with Signature)
    
    alt Delivery Success
        WebhookReceiver-->>Worker: 200 OK
        Worker->>DB: Log Success
    else Delivery Failure
        WebhookReceiver-->>Worker: 500 Error / Timeout
        Worker->>DB: Log Failure & Schedule Retry
        Worker->>Redis: Re-enqueue (Delayed)
    end
```

## Components

1.  **Payment Service (API)**: Handles REST requests, validates input, ensures idempotency, and enqueues jobs.
2.  **Worker Service**: Consumes jobs from Redis (Payment Processing, Webhook Delivery, Refund Processing). Scalable independently.
3.  **Redis**: Job queue broker and shared state for idempotency (optional usage).
4.  **PostgreSQL**: Persistent storage for Payments, Refunds, Webhook Logs, and Idempotency Keys.
5.  **SDK Service**: Serves the embedded checkout widget.
6.  **Merchant Dashboard**: UI for merchants to view transactions and webhooks.

## Retry Mechanism (Webhooks)

Exponential backoff strategy:
- Attempt 1: Immediate
- Attempt 2: +1 min
- Attempt 3: +5 min
- Attempt 4: +30 min
- Attempt 5: +2 hrs
