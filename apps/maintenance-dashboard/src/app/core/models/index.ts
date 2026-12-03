export interface Application {
  id: string;
  name: string;
  description?: string;
  environment: string;
  createdAt: string;
  updatedAt: string;
  instanceCount: number;
  incidentCount: number;
  apiKey?: string;
}

export interface ApplicationInstance {
  id: string;
  applicationId: string;
  instanceId: string;
  hostname?: string;
  status: 'active' | 'inactive' | 'unhealthy';
  lastHeartbeat?: string;
  createdAt: string;
}

export interface Incident {
  id: string;
  applicationId: string;
  instanceId?: string;
  title: string;
  description?: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  status: 'open' | 'investigating' | 'awaiting_approval' | 'recovering' | 'resolved' | 'closed';
  source: string;
  firstSeenAt: string;
  lastSeenAt: string;
  occurrenceCount: number;
  assignedTo?: string;
  traceId?: string;
  fingerprint?: string;
}

export interface IncidentEvent {
  id: string;
  eventType: string;
  title: string;
  description?: string;
  timestamp: string;
  actor?: string;
}

export interface HealthStatus {
  applicationId: string;
  instanceId?: string;
  overallStatus: 'healthy' | 'degraded' | 'unhealthy' | 'unknown';
  categoryStatuses: Record<string, string>;
  evaluatedAt: string;
}

export interface MetricSnapshot {
  metricName: string;
  value: number;
  timestamp: string;
}

export interface AIDiagnosis {
  id: string;
  incidentId: string;
  summary: string;
  confidence: number;
  requiresHumanReview: boolean;
  model: string;
  provider: string;
  status: string;
  createdAt: string;
  causes: Array<{
    cause: string;
    confidence: number;
    evidence: string[];
  }>;
  recommendations: Array<{
    title: string;
    description: string;
    risk: 'low' | 'medium' | 'high';
  }>;
}

export interface RecoveryExecution {
  id: string;
  incidentId: string;
  action: string;
  status: 'pending' | 'approved' | 'executing' | 'executed' | 'failed' | 'rejected' | 'expired';
  parameters?: Record<string, unknown>;
  executedAt?: string;
  completedAt?: string;
  executedBy?: string;
  errorMessage?: string;
}

export interface ApprovalRequest {
  id: string;
  recoveryExecutionId: string;
  approverId?: string;
  decision: 'pending' | 'approved' | 'rejected';
  comment?: string;
  createdAt: string;
  action?: string;
  riskLevel?: string;
  requestedBy?: string;
  requestedAt?: string;
}

export interface DashboardStats {
  totalApplications: number;
  healthyApplications: number;
  degradedApplications: number;
  unhealthyApplications: number;
  totalIncidents: number;
  openIncidents: number;
  criticalIncidents: number;
  pendingApprovals: number;
}

export interface ApiResponse<T> {
  data: T;
  success: boolean;
  message?: string;
}
