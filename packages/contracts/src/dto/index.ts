export interface RegisterApplicationRequest {
  name: string;
  description?: string;
  environment: string;
  metadata?: Record<string, unknown>;
}

export interface RegisterApplicationResponse {
  applicationId: string;
  apiKey: string;
  sdkConfig: {
    endpoint: string;
    applicationId: string;
    instanceId?: string;
    heartbeatIntervalSeconds: number;
  };
}

export interface RegisterInstanceRequest {
  applicationId: string;
  instanceId: string;
  hostname?: string;
  metadata?: Record<string, unknown>;
}

export interface RegisterInstanceResponse {
  instanceId: string;
  status: 'active' | 'inactive';
}

export interface IncidentInput {
  applicationId: string;
  instanceId?: string;
  traceId?: string;
  fingerprint?: string;
  title: string;
  description?: string;
  severity?: 'low' | 'medium' | 'high' | 'critical';
  source?: 'sdk' | 'engine' | 'dashboard' | 'system';
  metadata?: Record<string, unknown>;
}

export interface IncidentUpdateInput {
  title?: string;
  description?: string;
  severity?: 'low' | 'medium' | 'high' | 'critical';
  status?: 'open' | 'investigating' | 'awaiting_approval' | 'recovering' | 'resolved' | 'closed';
  assignedTo?: string;
  resolutionNotes?: string;
  resolvedAt?: Date | null;
  closedAt?: Date | null;
  metadata?: Record<string, unknown>;
}

export interface IncidentTimelineInput {
  incidentId: string;
  eventType: 'signal_detected' | 'status_changed' | 'assigned' | 'resolved' | 'reopened' | 'note_added' | 'severity_changed';
  title: string;
  description?: string;
  actor?: string;
  metadata?: Record<string, unknown>;
}

export interface FingerprintInput {
  applicationId: string;
  fingerprint: string;
  title: string;
  message: string;
  metadata?: Record<string, unknown>;
}

export interface CreateIncidentFromSignalInput {
  applicationId: string;
  instanceId?: string;
  traceId?: string;
  fingerprint: string;
  title: string;
  description?: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  signalData: Record<string, unknown>;
}

export interface SignalGroupingResult {
  shouldCreateNew: boolean;
  existingIncidentId?: string;
  fingerprintId?: string;
  reason: string;
}

export interface RecoveryPolicyInput {
  applicationId: string;
  name: string;
  description?: string;
  actionId?: string;
  action: string;
  conditions: Record<string, unknown>;
  parameters?: Record<string, unknown>;
  autoApprove?: boolean;
  maxAttempts?: number;
  cooldownSeconds?: number;
}

export interface CreateRecoveryExecutionInput {
  incidentId: string;
  applicationId: string;
  instanceId?: string;
  actionId: string;
  action: string;
  parameters: Record<string, unknown>;
  triggeredBy: string;
}

export interface ApprovalActionInput {
  executionId: string;
  approverId: string;
  comment?: string;
}

export interface IntelligenceDiagnoseInput {
  incidentId: string;
}

export interface MetricDataPoint {
  metricName: string;
  value: number;
  timestamp: string;
  tags?: Record<string, string>;
}

export interface RecordMetricsInput {
  applicationId: string;
  instanceId?: string;
  dataPoints: MetricDataPoint[];
}
