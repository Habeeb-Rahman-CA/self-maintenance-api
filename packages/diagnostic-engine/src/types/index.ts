export type DiagnosticConfidence = 'low' | 'medium' | 'high';

export type DiagnosticStatus = 'pending' | 'completed' | 'failed';

export type DiagnosticCategory =
  | 'http_error'
  | 'database_failure'
  | 'performance_degradation'
  | 'queue_failure'
  | 'infrastructure_failure'
  | 'external_api_failure'
  | 'runtime_error'
  | 'unknown';

export interface IncidentContext {
  incidentId: string;
  applicationId: string;
  instanceId?: string;
  title: string;
  description?: string;
  severity: string;
  status: string;
  traceId?: string;
  fingerprint?: string;
  firstSeenAt: Date;
  lastSeenAt: Date;
  occurrenceCount: number;
  recentEvents: Array<{
    eventType: string;
    title: string;
    timestamp: Date;
    data?: Record<string, unknown>;
  }>;
  recentMetrics?: Array<{
    metricName: string;
    value: number;
    timestamp: Date;
    tags?: Record<string, string>;
  }>;
  recentDeployments?: Array<{
    version: string;
    deployedAt: Date;
    author?: string;
  }>;
}

export interface DiagnosticEvidenceItem {
  source: string;
  title: string;
  description?: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  data: Record<string, unknown>;
}

export interface DiagnosticRecommendation {
  action: string;
  description: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  automated: boolean;
}

export interface DiagnosticResult {
  category: DiagnosticCategory;
  rootCause: string;
  confidence: DiagnosticConfidence;
  evidence: DiagnosticEvidenceItem[];
  recommendations: DiagnosticRecommendation[];
  supportsAutoRemediation: boolean;
}

export interface DiagnosticProvider {
  supports(context: IncidentContext): boolean;
  investigate(context: IncidentContext): Promise<DiagnosticResult>;
}

export interface DiagnosticOrchestrationResult {
  incidentId: string;
  applicationId: string;
  overallRootCause: string;
  overallConfidence: DiagnosticConfidence;
  providerResults: DiagnosticResult[];
  allEvidence: DiagnosticEvidenceItem[];
  allRecommendations: DiagnosticRecommendation[];
  supportsAutoRemediation: boolean;
  investigatedAt: Date;
}

export interface DiagnosticRule {
  id: string;
  name: string;
  category: DiagnosticCategory;
  condition: (context: IncidentContext) => boolean;
  rootCause: string;
  confidence: DiagnosticConfidence;
  evidenceSources: string[];
  recommendations: DiagnosticRecommendation[];
}
