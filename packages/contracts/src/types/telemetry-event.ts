import { ContractVersion } from './contract';

export type TelemetryEventType =
  | 'http_request'
  | 'http_error'
  | 'exception'
  | 'health_check'
  | 'runtime_metric';

export interface TelemetryEvent {
  eventType: TelemetryEventType;
  timestamp: string;
  traceId?: string;
  spanId?: string;
  parentSpanId?: string;
  data: Record<string, unknown>;
}

export interface TelemetryBatchInput {
  version: ContractVersion;
  applicationId: string;
  instanceId: string;
  events: TelemetryEvent[];
}

export interface TelemetryIngestResponse {
  accepted: number;
  rejected: number;
  errors?: Array<{
    index: number;
    code: string;
    message: string;
  }>;
}

export interface HeartbeatRequest {
  version: ContractVersion;
  applicationId: string;
  instanceId: string;
  timestamp: string;
}

export interface HeartbeatResponse {
  status: 'ok';
  nextHeartbeatInSeconds: number;
}
