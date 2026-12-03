export interface TelemetryBatchInput {
  version: string;
  applicationId: string;
  instanceId: string;
  events: Array<{
    eventType: string;
    timestamp: string;
    traceId?: string;
    spanId?: string;
    parentSpanId?: string;
    data: Record<string, unknown>;
  }>;
}

export interface NormalizedEvent {
  eventType: string;
  timestamp: Date;
  traceId?: string;
  spanId?: string;
  parentSpanId?: string;
  data: Record<string, unknown>;
  title?: string;
}

export interface IngestionResult {
  accepted: number;
  rejected: number;
  errors: Array<{
    index: number;
    code: string;
    message: string;
  }>;
}

export interface SamplingDecision {
  sample: boolean;
  reason: string;
}
