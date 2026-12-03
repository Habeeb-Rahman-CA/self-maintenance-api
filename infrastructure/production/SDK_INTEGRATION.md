# Bilet Self-Maintenance SDK - Integration Guide

This guide shows how to integrate the Self-Maintenance SDK into your NestJS application.

## Overview

The SDK is a lightweight package that installs in your NestJS application to:
- Collect metrics, errors, and performance data
- Execute permitted local recovery operations
- Stream telemetry to the central Maintenance Engine

**Key design principle**: The SDK is a thin local agent. It does NOT coordinate system-wide recovery. The central Engine is the source of truth for incident state and recovery decisions.

## Installation

```bash
npm install @bilet/nestjs-sdk
# or
pnpm add @bilet/nestjs-sdk
```

## Basic Setup

### 1. Register your application

First, register your API with the central Maintenance Engine to get an SDK configuration:

```bash
curl -X POST https://api.yourdomain.com/api/applications \
  -H "Content-Type: application/json" \
  -d '{
    "name": "my-api",
    "description": "My production API",
    "environment": "production",
    "metadata": {"team": "platform", "region": "us-east-1"}
  }'
```

Response:
```json
{
  "applicationId": "550e8400-e29b-41d4-a716-446655440000",
  "apiKey": "sk_live_abc123def456",
  "sdkConfig": {
    "endpoint": "https://api.yourdomain.com/api",
    "applicationId": "550e8400-e29b-41d4-a716-446655440000",
    "heartbeatIntervalSeconds": 30
  }
}
```

Save the `apiKey` and `sdkConfig` - you'll need them for SDK configuration.

### 2. Add SDK to your NestJS module

```typescript
// src/app.module.ts
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { SelfMaintainSdkModule } from '@bilet/nestjs-sdk';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    SelfMaintainSdkModule.forRoot({
      applicationId: process.env.MAINTENANCE_APPLICATION_ID,
      applicationName: process.env.MAINTENANCE_APPLICATION_NAME,
      environment: process.env.MAINTENANCE_ENVIRONMENT,
      version: process.env.APP_VERSION,
      instanceId: process.env.MAINTENANCE_INSTANCE_ID,
      endpoint: process.env.MAINTENANCE_ENDPOINT,
      // Optional: recovery configuration
      recovery: {
        enabled: true,
        engineEndpoint: process.env.MAINTENANCE_ENDPOINT,
        apiKey: process.env.MAINTENANCE_API_KEY,
        pollIntervalMs: 10000,
        commandTimeoutMs: 30000,
      },
    }),
  ],
})
export class AppModule {}
```

### 3. Environment variables

Create a `.env` file:

```env
MAINTENANCE_APPLICATION_ID=550e8400-e29b-41d4-a716-446655440000
MAINTENANCE_APPLICATION_NAME=my-api
MAINTENANCE_ENVIRONMENT=production
MAINTENANCE_INSTANCE_ID=instance-01
MAINTENANCE_ENDPOINT=https://api.yourdomain.com/api
MAINTENANCE_API_KEY=sk_live_abc123def456
APP_VERSION=1.0.0
```

## What the SDK Automatically Captures

Once initialized, the SDK automatically:

| Telemetry Type | What's Collected | How |
|---------------|-----------------|-----|
| HTTP requests | Method, URL, status code, duration, headers (sanitized) | NestJS interceptor |
| HTTP errors | Error status, message, stack trace | NestJS exception filter |
| Exceptions | Unhandled errors, stack traces | NestJS exception filter |
| Health checks | Health check results | NestJS interceptor |
| Runtime metrics | CPU, memory, event loop lag | Periodic collection |

### Sensitive Data Filtering

The SDK automatically filters sensitive data:
- **Headers**: `authorization`, `cookie`, `x-api-key`, `x-auth-token`
- **Query params**: `password`, `token`, `apikey`, `api_key`, `access_token`, `secret`, `key`

These are replaced with `[REDACTED]` before transmission.

## Trace Context Propagation

The SDK automatically extracts and propagates W3C trace context (`traceparent` header) for distributed tracing. This connects errors to the corresponding requests and database operations.

## Local Recovery Operations

The SDK can execute local recovery operations when instructed by the central Engine. Available actions:

| Action | Risk Level | Approval Required | Description |
|--------|-----------|-------------------|-------------|
| `retry_failed_job` | Low | No | Retry a failed background job |
| `reconnect_redis` | Medium | No | Reconnect to Redis cache |
| `restart_worker` | High | Yes | Restart a worker process |
| `activate_circuit_breaker` | Medium | No | Activate circuit breaker for a service |
| `scale_worker_replicas` | Medium | Yes | Scale worker replicas up/down |

### Registering a Local Recovery Handler

To handle recovery actions locally:

```typescript
// src/recovery/recovery.module.ts
import { Module, OnModuleInit } from '@nestjs/common';
import { LocalActionExecutor } from '@bilet/nestjs-sdk';
import { RecoveryActionHandler } from '@bilet/recovery-engine';

@Module({
  providers: [LocalActionExecutor, RecoveryJobProcessor],
})
export class RecoveryModule implements OnModuleInit {
  constructor(
    private readonly executor: LocalActionExecutor,
    private readonly jobProcessor: RecoveryJobProcessor,
  ) {}

  async onModuleInit() {
    // Register handlers for actions your app can execute
    this.executor.registerAction('retry_failed_job', {
      execute: async (context) => {
        return this.jobProcessor.retry(context.parameters.jobId);
      },
      validateParameters: (params) => !!params.jobId,
    });

    this.executor.registerAction('restart_worker', {
      execute: async (context) => {
        return this.jobProcessor.restart(context.parameters.workerId);
      },
      validateParameters: (params) => !!params.workerId,
    });
  }
}
```

### Recovery Flow

1. Engine detects an incident and decides a recovery action is needed
2. Engine creates a maintenance command and stores it
3. SDK polls the Engine for pending commands
4. SDK retrieves the command, validates the signature
5. SDK executes the registered local action
6. SDK reports the result back to the Engine
7. Engine verifies the outcome and updates the incident

## Testing the Integration

### Test Endpoints

Add these test endpoints to your API to verify the SDK:

```typescript
// src/app.controller.ts
@Controller()
export class AppController {
  @Get('health')
  health() {
    return { status: 'ok', timestamp: new Date().toISOString() };
  }

  @Get('error')
  error() {
    throw new Error('Simulated error for monitoring');
  }

  @Get('slow')
  async slow() {
    return new Promise((resolve) => {
      setTimeout(() => resolve({ message: 'slow response' }), 2000);
    });
  }
}
```

Then:
1. Call `GET /health` - should appear as healthy telemetry
2. Call `GET /error` - should create an incident in the Engine
3. Call `GET /slow` - should appear as slow request in metrics
4. Check the Dashboard to see the incident and health status

## Verification Checklist

- [ ] SDK installed and imported in AppModule
- [ ] SDK configured with correct applicationId, endpoint, and API key
- [ ] Application registered in the Maintenance Engine
- [ ] HTTP requests generate telemetry events
- [ ] Exceptions are captured and reported
- [ ] Health checks are reported
- [ ] Sensitive data (passwords, tokens) is filtered
- [ ] Dashboard shows the application health
- [ ] Test errors create incidents in the Dashboard
- [ ] Recovery actions can be executed (if configured)

## Troubleshooting

| Issue | Likely Cause | Solution |
|-------|-------------|----------|
| No telemetry received | Wrong endpoint URL | Check `MAINTENANCE_ENDPOINT` env var |
| SDK crashes on startup | Invalid configuration | Check all required env vars are set |
| Incidents not created | Engine not receiving telemetry | Check OTel Collector and Engine logs |
| Recovery actions not executing | Handler not registered | Check `registerAction()` calls |
| Sensitive data not filtered | Custom headers not in deny list | Add custom headers to `SensitiveConfig` |
| SDK blocks requests | Telemetry export blocking | Ensure async export is used (default) |

## Support

For issues or questions, contact the platform team or check the Dashboard logs.
