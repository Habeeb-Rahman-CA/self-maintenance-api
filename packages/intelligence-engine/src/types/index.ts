export type AIProvider = 'ollama' | 'openai' | 'anthropic' | 'local';

export type AIStatus = 'pending' | 'completed' | 'failed' | 'rate_limited';

export type RiskLevel = 'low' | 'medium' | 'high';

export interface AIDiagnosticResponse {
  summary: string;
  probableCauses: Array<{
    cause: string;
    confidence: number; // 0-1
    evidence: string[];
  }>;
  recommendations: Array<{
    title: string;
    description: string;
    risk: RiskLevel;
  }>;
  requiresHumanReview: boolean;
}

export interface AIContext {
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
  relatedTraces?: Array<{
    traceId: string;
    spanId?: string;
    eventType: string;
    title: string;
    timestamp: Date;
  }>;
  relatedIncidents?: Array<{
    incidentId: string;
    title: string;
    status: string;
    severity: string;
    similarity: number; // 0-1
  }>;
  recentDeployments?: Array<{
    version: string;
    deployedAt: Date;
    author?: string;
  }>;
  infrastructureHealth?: Array<{
    component: string;
    status: string;
    details?: Record<string, unknown>;
  }>;
}

export interface AIUsageRecord {
  applicationId: string;
  incidentId?: string;
  model: string;
  provider: AIProvider;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCost: number;
  status: AIStatus;
}

export interface AICacheEntry {
  cacheKey: string;
  applicationId: string;
  diagnosisId?: string;
  response: AIDiagnosticResponse;
  expiresAt: Date;
}

export interface SanitizationRule {
  name: string;
  pattern: RegExp;
  replacement: string;
}

export interface AIConfig {
  provider: AIProvider;
  model: string;
  endpoint?: string;
  apiKey?: string;
  maxTokens: number;
  temperature: number;
  enableCache: boolean;
  cacheTtlSeconds: number;
  maxContextSize: number;
  requireHumanReview: boolean;
  allowedActions: string[]; // actions AI can recommend
  blockedPatterns: RegExp[]; // patterns that trigger human review
}

export const DEFAULT_AI_CONFIG: AIConfig = {
  provider: 'ollama',
  model: 'llama3.1:8b',
  endpoint: 'http://localhost:11434',
  maxTokens: 2000,
  temperature: 0.3,
  enableCache: true,
  cacheTtlSeconds: 3600,
  maxContextSize: 8000,
  requireHumanReview: true,
  allowedActions: [
    'restart_service',
    'clear_cache',
    'scale_resources',
    'rollback_deployment',
  ],
  blockedPatterns: [
    /password/i,
    /secret/i,
    /token/i,
    /api_key/i,
    /credential/i,
  ],
};
