# Bilet Self-Maintenance — API Communication Contract (v1)

This document defines the canonical REST contract between the Self-Maintenance SDK, the central Maintenance Engine, and the Maintenance Dashboard. All endpoints are versioned under `/api/v1/`. Every endpoint enforces tenant-level authorization.

## Base URL

```
https://api.yourdomain.com/api/v1
```

## Authentication

All requests require a Bearer token in the `Authorization` header:

```
Authorization: Bearer <api_key>
```

API keys are issued when an application is registered via `POST /applications`.

## Tenant Isolation

Every request is scoped to the authenticated application's tenant. Resources (incidents, recovery executions, policies) are filtered by `applicationId` derived from the API key. Cross-tenant access returns `403 Forbidden`.

## Versioning

The API contract is versioned as `v1`. Breaking changes introduce `v2`. Minor, backward-compatible additions may be added to `v1`.

---

## 1. Application Management

### POST /applications

Register a new monitored application. Returns SDK configuration including an API key.

**Request**
```json
{
  "name": "my-api",
  "description": "My production API",
  "environment": "production",
  "metadata": { "team": "platform", "region": "us-east-1" }
}
```

**Response (201)**
```json
{
  "applicationId": "550e8400-e29b-41d4-a716-446655440000",
  "apiKey": "sk_live_abc123def456",
  "sdkConfig": {
    "endpoint": "https://api.yourdomain.com/api/v1",
    "applicationId": "550e8400-e29b-41d4-a716-446655440000",
    "heartbeatIntervalSeconds": 30
  }
}
```

### GET /applications

List all applications for the authenticated tenant.

**Response (200)**
```json
{
  "items": [
    {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "name": "my-api",
      "environment": "production",
      "instanceCount": 3,
      "incidentCount": 2,
      "createdAt": "2024-01-15T10:30:00Z",
      "updatedAt": "2024-01-15T10:30:00Z"
    }
  ],
  "total": 1
}
```

### GET /applications/:id

Get application details including registered instances and recent incidents.

**Response (200)**
```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "name": "my-api",
  "environment": "production",
  "instances": [
    {
      "id": "inst-1",
      "instanceId": "instance-01",
      "hostname": "host-01",
      "status": "active",
      "lastHeartbeat": "2024-01-15T10:45:00Z"
    }
  ],
  "incidents": [
    {
      "id": "inc-1",
      "title": "Database connection pool exhaustion",
      "status": "open",
      "severity": "high",
      "detectedAt": "2024-01-15T09:00:00Z"
    }
  ],
  "metadata": {}
}
```

### PATCH /applications/:id

Update application configuration.

**Request**
```json
{
  "name": "my-api",
  "description": "Updated description",
  "environment": "production",
  "metadata": { "team": "platform", "region": "eu-west-1" }
}
```

### DELETE /applications/:id

Deactivate an application (soft delete). Stops telemetry ingestion for this application.

---

## 2. SDK Telemetry Ingestion

SDKs send telemetry via the ingestion endpoints. Metrics use OTLP where possible; the JSON endpoints below are for SDKs that cannot use OTLP.

### POST /ingestion/events

Submit a batch of telemetry events from an SDK.

**Headers**
```
X-Application-Id: <applicationId>
X-Instance-Id: <instanceId>
Authorization: Bearer <apiKey>
Content-Type: application/json
```

**Request**
```json
{
  "version": "v1",
  "events": [
    {
      "eventType": "http_request",
      "timestamp": "2024-01-15T10:30:00.123Z",
      "traceId": "4bf92f3577b34da6a3ce929d0e0e4736",
      "spanId": "00f067aa0ba902b7",
      "parentSpanId": "00f067aa0ba902b7",
      "data": {
        "method": "GET",
        "url": "/api/users",
        "statusCode": 200,
        "durationMs": 45
      }
    },
    {
      "eventType": "http_error",
      "timestamp": "2024-01-15T10:30:05.456Z",
      "traceId": "4bf92f3577b34da6a3ce929d0e0e4736",
      "spanId": "00f067aa0ba902b8",
      "data": {
        "method": "GET",
        "url": "/api/users/999",
        "statusCode": 500,
        "durationMs": 2000,
        "errorName": "InternalServerError",
        "errorMessage": "Database connection timeout"
      }
    }
  ]
}
```

**Response (200)**
```json
{
  "accepted": 2,
  "rejected": 0,
  "errors": []
}
```

### POST /ingestion/metrics

Submit runtime metrics (CPU, memory, etc.) as an alternative to OTLP.

**Request**
```json
{
  "version": "v1",
  "metrics": [
    {
      "metricName": "process_cpu_usage_percent",
      "value": 72.5,
      "timestamp": "2024-01-15T10:30:00Z",
      "tags": { "instanceId": "instance-01" }
    },
    {
      "metricName": "process_memory_usage_percent",
      "value": 68.3,
      "timestamp": "2024-01-15T10:30:00Z",
      "tags": { "instanceId": "instance-01" }
    }
  ]
}
```

### POST /ingestion/heartbeats

Report SDK instance heartbeat to indicate the agent is alive.

**Request**
```json
{
  "version": "v1",
  "instanceId": "instance-01",
  "timestamp": "2024-01-15T10:30:00Z"
}
```

**Response (200)**
```json
{
  "status": "ok",
  "nextHeartbeatInSeconds": 30
}
```

Missing heartbeats for more than 2× the heartbeat interval mark the instance as unreachable and may raise an incident.

---

## 3. Incident Management

### GET /incidents

List incidents for the authenticated tenant.

**Query Parameters**
- `applicationId` — filter by application
- `status` — open, investigating, awaiting_approval, recovering, resolved, closed
- `severity` — low, medium, high, critical
- `page` — page number (default 1)
- `limit` — page size (default 20)

**Response (200)**
```json
{
  "items": [
    {
      "id": "inc-1",
      "applicationId": "550e8400-e29b-41d4-a716-446655440000",
      "instanceId": "inst-1",
      "traceId": "4bf92f3577b34da6a3ce929d0e0e4736",
      "fingerprint": "a1b2c3d4e5f6",
      "title": "Database connection pool exhaustion",
      "description": "Connection pool exceeded 90% utilization",
      "severity": "high",
      "status": "open",
      "source": "sdk",
      "firstSeenAt": "2024-01-15T09:00:00Z",
      "lastSeenAt": "2024-01-15T10:30:00Z",
      "occurrenceCount": 5,
      "assignedTo": null,
      "traceId": "4bf92f3577b34da6a3ce929d0e0e4736",
      "fingerprint": "a1b2c3d4e5f6"
    }
  ],
  "total": 1
}
```

### GET /incidents/:id

Get incident details including timeline, error groups, related traces, and recovery executions.

**Response (200)**
```json
{
  "id": "inc-1",
  "applicationId": "550e8400-e29b-41d4-a716-446655440000",
  "instanceId": "inst-1",
  "title": "Database connection pool exhaustion",
  "description": "Connection pool exceeded 90% utilization",
  "severity": "high",
  "status": "open",
  "source": "sdk",
  "firstSeenAt": "2024-01-15T09:00:00Z",
  "lastSeenAt": "2024-01-15T10:30:00Z",
  "occurrenceCount": 5,
  "assignedTo": null,
  "resolutionNotes": null,
  "traceId": "4bf92f3577b34da6a3ce929d0e0e4736",
  "fingerprint": "a1b2c3d4e5f6",
  "timeline": [
    {
      "id": "tl-1",
      "eventType": "signal_detected",
      "title": "Incident created",
      "description": "Incident detected from sdk",
      "actor": "system",
      "timestamp": "2024-01-15T09:00:00Z",
      "metadata": { "source": "sdk", "severity": "high" }
    },
    {
      "id": "tl-2",
      "eventType": "status_changed",
      "title": "Status changed to investigating",
      "description": "Incident status changed from open to investigating",
      "actor": "admin-1",
      "timestamp": "2024-01-15T09:05:00Z",
      "metadata": { "previousStatus": "open", "newStatus": "investigating" }
    }
  ],
  "errorGroups": [
    {
      "id": "eg-1",
      "fingerprint": "a1b2c3d4e5f6",
      "title": "Database connection timeout",
      "message": "connection pool timeout after 30s",
      "count": 5,
      "firstSeen": "2024-01-15T09:00:00Z",
      "lastSeen": "2024-01-15T10:30:00Z"
    }
  ],
  "relatedTraces": [
    {
      "traceId": "4bf92f3577b34da6a3ce929d0e0e4736",
      "spanId": "00f067aa0ba902b8",
      "eventType": "http_error",
      "title": "HTTP Error 500 GET /api/users/999",
      "timestamp": "2024-01-15T10:30:05.456Z"
    }
  ],
  "recurrenceInfo": null
}
```

### PATCH /incidents/:id/status

Update incident status.

**Request**
```json
{
  "status": "investigating",
  "assignedTo": "admin-1"
}
```

Valid transitions: `open → investigating`, `open → awaiting_approval`, `open → recovering`, `open → resolved`, `open → closed`, `investigating → awaiting_approval`, `investigating → recovering`, `investigating → resolved`, `investigating → closed`, `investigating → open`, `awaiting_approval → recovering`, `awaiting_approval → investigating`, `awaiting_approval → closed`, `recovering → resolved`, `recovering → investigating`, `recovering → closed`, `resolved → closed`, `resolved → open`, `closed → open`.

### GET /incidents/:id/timeline

Get all timeline events for an incident.

**Response (200)**
```json
{
  "items": [
    {
      "id": "tl-1",
      "eventType": "signal_detected",
      "title": "Incident created",
      "description": "Incident detected from sdk",
      "actor": "system",
      "timestamp": "2024-01-15T09:00:00Z",
      "metadata": { "source": "sdk", "severity": "high" }
    }
  ]
}
```

---

## 4. Recovery Management

### GET /recovery/policies

List recovery policies for the authenticated tenant.

**Response (200)**
```json
{
  "items": [
    {
      "id": "pol-1",
      "applicationId": "550e8400-e29b-41d4-a716-446655440000",
      "name": "Retry failed jobs",
      "description": "Automatically retry failed background jobs",
      "actionId": "retry_failed_job",
      "action": "retry_failed_job",
      "conditions": { "errorRate": { "threshold": 5, "windowSeconds": 300 } },
      "parameters": { "maxRetries": 3 },
      "autoApprove": true,
      "isActive": true,
      "maxAttempts": 3,
      "cooldownSeconds": 60,
      "createdAt": "2024-01-15T08:00:00Z",
      "updatedAt": "2024-01-15T08:00:00Z"
    }
  ],
  "total": 1
}
```

### POST /recovery/policies

Create a recovery policy.

**Request**
```json
{
  "name": "Restart worker on high error rate",
  "description": "Restart worker when error rate exceeds 10%",
  "actionId": "restart_worker",
  "action": "restart_worker",
  "conditions": { "errorRate": { "threshold": 10, "windowSeconds": 300 } },
  "parameters": { "graceful": true },
  "autoApprove": false,
  "maxAttempts": 3,
  "cooldownSeconds": 300
}
```

### POST /recovery/actions

Request a recovery action for an incident.

**Request**
```json
{
  "incidentId": "inc-1",
  "applicationId": "550e8400-e29b-41d4-a716-446655440000",
  "instanceId": "inst-1",
  "actionId": "restart_worker",
  "parameters": { "workerId": "worker-1", "graceful": true },
  "triggeredBy": "admin-1"
}
```

**Response (200)**
```json
{
  "executionId": "exec-123",
  "status": "pending",
  "requiresApproval": true
}
```

If `requiresApproval` is true, the execution awaits admin approval before execution.

### GET /recovery/executions

List recovery executions for the authenticated tenant.

**Query Parameters**
- `incidentId` — filter by incident
- `applicationId` — filter by application
- `status` — pending, approved, executing, executed, failed, rejected, expired
- `page` — page number (default 1)
- `limit` — page size (default 20)

**Response (200)**
```json
{
  "items": [
    {
      "id": "exec-123",
      "incidentId": "inc-1",
      "policyId": "pol-1",
      "actionId": "retry_failed_job",
      "action": "retry_failed_job",
      "status": "executed",
      "parameters": { "jobId": "job-456" },
      "result": { "jobId": "job-456", "retried": true },
      "preExecutionSnapshot": { "overallStatus": "unhealthy" },
      "postExecutionSnapshot": { "overallStatus": "healthy" },
      "rollbackStatus": null,
      "executedAt": "2024-01-15T10:35:00Z",
      "completedAt": "2024-01-15T10:35:05Z",
      "executedBy": "sdk",
      "actorId": "admin-1",
      "errorMessage": null,
      "commandId": "cmd-789"
    }
  ],
  "total": 1
}
```

### POST /approvals/:id/approve

Approve a pending recovery action.

**Request**
```json
{
  "comment": "Approved for production use"
}
```

### POST /approvals/:id/reject

Reject a pending recovery action.

**Request**
```json
{
  "comment": "Not approved - insufficient justification"
}
```

### GET /recovery/actions

List available recovery actions.

**Response (200)**
```json
{
  "items": [
    {
      "id": "retry_failed_job",
      "name": "Retry Failed Job",
      "description": "Retry a failed background job in the queue",
      "riskLevel": "low",
      "requiresApproval": false,
      "timeoutSeconds": 120,
      "isActive": true
    },
    {
      "id": "restart_worker",
      "name": "Restart Worker",
      "description": "Restart a worker process or service",
      "riskLevel": "high",
      "requiresApproval": true,
      "timeoutSeconds": 300,
      "isActive": true
    }
  ],
  "total": 5
}
```

### SDK Pull-Based Command Retrieval

SDKs poll for pending maintenance commands:

#### GET /recovery/commands/pending

**Headers**
```
X-Application-Id: <applicationId>
X-Instance-Id: <instanceId>
Authorization: Bearer <apiKey>
```

**Query Parameters**
- `applicationId` — application ID
- `instanceId` — instance ID (optional)

**Response (200)**
```json
{
  "items": [
    {
      "commandId": "cmd-789",
      "action": "restart_worker",
      "parameters": { "workerId": "worker-1", "graceful": true },
      "expiresAt": "2024-01-15T11:00:00Z"
    }
  ]
}
```

#### POST /recovery/commands/:commandId/retrieve

Mark a command as retrieved by the SDK.

#### POST /recovery/commands/:commandId/execute

Report execution result.

**Request**
```json
{
  "result": { "workerId": "worker-1", "restarted": true },
  "success": true,
  "errorMessage": null
}
```

---

## 5. Intelligence / AI Diagnosis

### POST /intelligence/diagnose

Request AI diagnosis for an incident.

**Request**
```json
{
  "incidentId": "inc-1"
}
```

**Response (200)**
```json
{
  "success": true,
  "diagnosis": {
    "id": "diag-1",
    "summary": "Database connection pool exhaustion detected",
    "confidence": 0.87,
    "requiresHumanReview": true,
    "causes": [
      {
        "cause": "Connection pool not being released properly",
        "confidence": 0.85,
        "evidence": ["Connection count exceeded 90%", "Multiple requests timing out"]
      }
    ],
    "recommendations": [
      {
        "title": "Inspect connection pool usage",
        "description": "Review database connection pool configuration",
        "risk": "medium"
      }
    ]
  }
}
```

### GET /intelligence/diagnosis/:incidentId

Get diagnosis history for an incident.

**Response (200)**
```json
{
  "items": [
    {
      "id": "diag-1",
      "summary": "Database connection pool exhaustion detected",
      "confidence": 0.87,
      "requiresHumanReview": true,
      "model": "llama3.1:8b",
      "provider": "ollama",
      "status": "completed",
      "createdAt": "2024-01-15T10:35:00Z",
      "completedAt": "2024-01-15T10:35:05Z",
      "causes": [
        {
          "cause": "Connection pool not being released properly",
          "confidence": 0.85,
          "evidence": ["Connection count exceeded 90%"]
        }
      ],
      "recommendations": [
        {
          "title": "Inspect connection pool usage",
          "description": "Review database connection pool configuration",
          "risk": "medium"
        }
      ]
    }
  ]
}
```

### GET /intelligence/usage

Get AI usage statistics for cost tracking.

**Query Parameters**
- `applicationId` — filter by application
- `days` — lookback window in days (default 30)

**Response (200)**
```json
{
  "totalRequests": 42,
  "totalTokens": 125000,
  "estimatedCost": 0.25,
  "byProvider": [
    { "provider": "ollama", "count": 40, "cost": 0 },
    { "provider": "openai", "count": 2, "cost": 0.25 }
  ],
  "byStatus": [
    { "status": "success", "count": 38 },
    { "status": "error", "count": 4 }
  ]
}
```

---

## 6. Error Response Format

All error responses use this format:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": { "field": "email", "issue": "required" }
  },
  "timestamp": "2024-01-15T10:30:00Z",
  "requestId": "req-abc123"
}
```

### HTTP Status Codes

| Code | Meaning |
|------|---------|
| 200 | OK |
| 201 | Created |
| 400 | Bad Request — invalid input |
| 401 | Unauthorized — missing or invalid API key |
| 403 | Forbidden — tenant isolation violation |
| 404 | Not Found — resource does not exist |
| 409 | Conflict — resource already exists |
| 422 | Unprocessable Entity — validation error |
| 429 | Too Many Requests — rate limit exceeded |
| 500 | Internal Server Error |

### Error Codes

| Code | Meaning |
|------|---------|
| `VALIDATION_ERROR` | Request validation failed |
| `UNAUTHORIZED` | Missing or invalid authentication |
| `FORBIDDEN` | Tenant isolation violation |
| `NOT_FOUND` | Resource not found |
| `CONFLICT` | Resource already exists |
| `RATE_LIMITED` | Rate limit exceeded |
| `INTERNAL_ERROR` | Server error |
| `TELEMETRY_INVALID` | Invalid telemetry batch |
| `INCIDENT_INVALID` | Invalid incident state transition |

---

## 7. Rate Limiting

| Endpoint | Limit | Burst |
|----------|-------|-------|
| `POST /ingestion/events` | 500 req/min | 20 |
| `POST /ingestion/metrics` | 500 req/min | 20 |
| `POST /ingestion/heartbeats` | 100 req/min | 10 |
| `POST /recovery/actions` | 10 req/min | 5 |
| `POST /intelligence/diagnose` | 5 req/min | 3 |
| All other endpoints | 100 req/min | 30 |

Rate limit headers are included in responses:
```
X-RateLimit-Limit: 100
X-RateLimit-Remaining: 95
X-RateLimit-Reset: 1705333800
```

---

## 8. SDK-to-Engine Contract Summary

| Direction | Endpoint | Purpose | Auth |
|-----------|----------|---------|------|
| SDK → Engine | `POST /ingestion/events` | Telemetry events | API key |
| SDK → Engine | `POST /ingestion/metrics` | Runtime metrics | API key |
| SDK → Engine | `POST /ingestion/heartbeats` | SDK heartbeat | API key |
| SDK → Engine | `GET /recovery/commands/pending` | Poll for recovery commands | API key |
| SDK → Engine | `POST /recovery/commands/:id/retrieve` | Mark command retrieved | API key |
| SDK → Engine | `POST /recovery/commands/:id/execute` | Report execution result | API key |
| Engine → SDK | N/A | Engine never calls SDK directly | N/A |

The Engine never initiates outbound calls to SDKs. All SDK-Engine communication is SDK-initiated.

---

## 9. Change Log

| Version | Date | Changes |
|---------|------|---------|
| v1 | 2024-01-15 | Initial contract definition |
