# @bilet/nestjs-sdk

Self-Maintenance SDK for NestJS applications.

## Installation

```bash
npm install @bilet/nestjs-sdk
# or in the monorepo
pnpm add @bilet/nestjs-sdk
```

## Usage

### Static configuration (forRoot)

```typescript
import { Module } from '@nestjs/common';
import { SelfMaintainSdkModule } from '@bilet/nestjs-sdk';

@Module({
  imports: [
    SelfMaintainSdkModule.forRoot({
      applicationId: 'my-api',
      applicationName: 'My API',
      environment: 'production',
      version: '1.0.0',
      instanceId: 'instance-01',
      endpoint: 'http://localhost:3000',
    }),
  ],
})
export class AppModule {}
```

### Async configuration (forRootAsync)

```typescript
SelfMaintainSdkModule.forRootAsync({
  useFactory: () => ({
    applicationId: process.env.APP_ID,
    applicationName: process.env.APP_NAME,
    environment: process.env.APP_ENV,
    version: process.env.APP_VERSION,
    instanceId: process.env.INSTANCE_ID,
    endpoint: process.env.SDK_ENDPOINT,
  }),
})
```

## Features

- HTTP request/response monitoring via NestJS interceptor
- Exception monitoring via NestJS exception filter
- Async telemetry export with batching, retry, and bounded buffering
- Application identity tracking
- Sensitive data filtering (headers, query params)
