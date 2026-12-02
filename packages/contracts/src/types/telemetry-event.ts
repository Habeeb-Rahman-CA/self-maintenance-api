import { ContractVersion } from './contract';

export type TelemetryEventType =
  | 'http_request'
  | 'http_error'
  | 'exception'
  | 'health_check'
  | 'runtime_metric';

export interface TelemetryEvent {
  applicationId: string;
  instanceId: string;
  eventType: TelemetryEventType;
  timestamp: string;
  data: Record<string, unknown>;
}

export interface TelemetryBatch {
  version: ContractVersion;
  applicationId: string;
  instanceId: string;
  events: TelemetryEvent[];
}

export interface TelemetryIngestRequest {
  batch: TelemetryBatch;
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
