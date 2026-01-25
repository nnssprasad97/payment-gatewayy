# API Error Codes Reference

## HTTP Status Codes

| Status | Description | Common Causes |
|--------|-------------|---------------|
| 200 | OK | Successful GET request |
| 201 | Created | Successful POST request |
| 400 | Bad Request | Invalid input, validation failure |
| 401 | Unauthorized | Missing or invalid API credentials |
| 404 | Not Found | Resource doesn't exist |
| 429 | Too Many Requests | Rate limit exceeded |
| 500 | Internal Server Error | Server-side error |

## Error Response Format

All error responses follow this structure:

```json
{
  "error": {
    "code": "ERROR_CODE",
    "description": "Human-readable error message"
  }
}
```

## Error Codes

### Authentication Errors (401)

#### `AUTHENTICATION_ERROR`
**Description**: API credentials are missing or invalid

**Common Causes**:
- Missing `x-api-key` or `x-api-secret` headers
- Invalid API key/secret combination
- API keys don't match any merchant in database

**Solution**: Verify your API credentials and retry

**Example**:
```json
{
  "error": {
    "code": "AUTHENTICATION_ERROR",
    "description": "Missing API credentials"
  }
}
```

### Validation Errors (400)

#### `VALIDATION_ERROR`
**Description**: Request body failed validation

**Common Causes**:
- Missing required fields
- Invalid field types (e.g., string instead of number)
- Invalid field values (e.g., negative amount)
- Invalid currency code
- Invalid payment method

**Solution**: Check request body against API schema

**Example**:
```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "description": "\"amount\" must be a positive number"
  }
}
```

#### `BAD_REQUEST_ERROR`
**Description**: Request is invalid for business logic reasons

**Common Causes**:
- Payment not in capturable state
- Refund amount exceeds available amount
- Payment not in refundable state (must be 'success')

**Solution**: Check payment state before operation

**Example**:
```json
{
  "error": {
    "code": "BAD_REQUEST_ERROR",
    "description": "Payment not in refundable state"
  }
}
```

### Rate Limiting (429)

#### `RATE_LIMIT_EXCEEDED`
**Description**: Too many requests from this merchant or IP

**Limits**:
- **Per Merchant**: 100 requests per 15 minutes
- **Per IP**: 500 requests per 15 minutes

**Headers**:
```
RateLimit-Limit: 100
RateLimit-Remaining: 0
RateLimit-Reset: 1706198400
```

**Solution**: Wait until reset time or reduce request frequency

**Example**:
```json
{
  "error": {
    "code": "RATE_LIMIT_EXCEEDED",
    "description": "Merchant rate limit exceeded. Please try again later."
  }
}
```

### Server Errors (500)

#### `INTERNAL_SERVER_ERROR`
**Description**: Unexpected server-side error

**Common Causes**:
- Database connection failure
- Unhandled exception in code
- External service timeout

**Solution**: Retry request with exponential backoff

**Example**:
```json
{
  "error": {
    "code": "INTERNAL_SERVER_ERROR",
    "description": "Something went wrong"
  }
}
```

## Webhook Error Scenarios

### Invalid Signature
**HTTP Status**: 401

**Description**: Webhook signature verification failed

**Cause**: 
- Incorrect webhook secret
- Payload tampered in transit
- Replay attack

**Solution**: Verify webhook secret matches merchant configuration

### Webhook Delivery Failure
**Retry Policy**: 
- Attempt 1: Immediate
- Attempt 2: +60 seconds
- Attempt 3: +5 minutes
- Attempt 4: +30 minutes
- Attempt 5: +2 hours

**Test Mode** (faster retries):
- Attempt 1: Immediate
- Attempt 2: +5 seconds
- Attempt 3: +10 seconds
- Attempt 4: +15 seconds
- Attempt 5: +20 seconds

After 5 failed attempts, webhook status is marked as 'failed'

## Best Practices

1. **Always check error codes**: Use `error.code` for programmatic error handling
2. **Log all errors**: Include request ID from `x-request-id` header
3. **Implement retries**: Use exponential backoff for 500-series errors
4. **Monitor rate limits**: Check `RateLimit-Remaining` header
5. **Validate before sending**: Reduce validation errors with client-side validation

## Getting Help

- Check audit logs: `GET /api/v1/audit-logs` (admin only)
- Review webhook logs: `GET /api/v1/webhooks`
- Contact support with request ID for faster resolution
