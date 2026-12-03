import { TelemetryEventType } from '@bilet/contracts';

export interface SdkOptions {
  applicationId: string;
  applicationName: string;
  environment: string;
  version: string;
  instanceId?: string;
  endpoint: string;
  batchIntervalMs?: number;
  maxBatchSize?: number;
  maxBufferSize?: number;
  retryAttempts?: number;
  retryDelayMs?: number;
  disabled?: boolean;
  recovery?: {
    enabled?: boolean;
    engineEndpoint?: string;
    apiKey?: string;
    pollIntervalMs?: number;
    commandTimeoutMs?: number;
  };
}

export interface SdkOptionsFactory {
  createSdkOptions(): SdkOptions | Promise<SdkOptions>;
}

export interface TelemetryPayload {
  events: TelemetryEvent[];
}

export interface TelemetryEvent {
  eventType: TelemetryEventType;
  timestamp: string;
  data: Record<string, unknown>;
}

export interface SensitiveConfig {
  sensitiveHeaders: string[];
  sensitiveQueryParams: string[];
}

export interface TraceContext {
  traceId: string;
  spanId: string;
  parentSpanId?: string;
  traceFlags: string;
}

export const DEFAULT_SENSITIVE_CONFIG: SensitiveConfig = {
  sensitiveHeaders: ['authorization', 'cookie', 'x-api-key', 'x-auth-token'],
  sensitiveQueryParams: ['password', 'token', 'apikey', 'api_key', 'access_token', 'secret', 'key'],
};
