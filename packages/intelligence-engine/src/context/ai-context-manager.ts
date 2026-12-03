import {
  AIContext,
  AIConfig,
  DEFAULT_AI_CONFIG,
  SanitizationRule,
} from '../types';

const DEFAULT_SANITIZATION_RULES: SanitizationRule[] = [
  {
    name: 'password',
    pattern: /password["\s]*[:=]["\s]*([^\s,}]+)/gi,
    replacement: 'password: [REDACTED]',
  },
  {
    name: 'api_key',
    pattern: /api[_-]?key["\s]*[:=]["\s]*([^\s,}]+)/gi,
    replacement: 'api_key: [REDACTED]',
  },
  {
    name: 'access_token',
    pattern: /access[_-]?token["\s]*[:=]["\s]*([^\s,}]+)/gi,
    replacement: 'access_token: [REDACTED]',
  },
  {
    name: 'secret',
    pattern: /secret["\s]*[:=]["\s]*([^\s,}]+)/gi,
    replacement: 'secret: [REDACTED]',
  },
  {
    name: 'authorization_header',
    pattern: /Authorization["\s]*[:=]["\s]*Bearer\s+([^\s,}]+)/gi,
    replacement: 'Authorization: Bearer [REDACTED]',
  },
  {
    name: 'email',
    pattern: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
    replacement: '[EMAIL_REDACTED]',
  },
  {
    name: 'ip_address',
    pattern: /\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/g,
    replacement: '[IP_REDACTED]',
  },
  {
    name: 'jwt',
    pattern: /eyJ[a-zA-Z0-9_-]+\.eyJ[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+/g,
    replacement: '[JWT_REDACTED]',
  },
];

export class AIContextManager {
  private readonly config: AIConfig;
  private readonly sanitizationRules: SanitizationRule[];

  constructor(config: Partial<AIConfig> = {}) {
    this.config = { ...DEFAULT_AI_CONFIG, ...config };
    this.sanitizationRules = DEFAULT_SANITIZATION_RULES;
  }

  sanitizeText(text: string): string {
    let sanitized = text;
    for (const rule of this.sanitizationRules) {
      sanitized = sanitized.replace(rule.pattern, rule.replacement);
    }
    return sanitized;
  }

  sanitizeObject(obj: Record<string, unknown>): Record<string, unknown> {
    const sanitized: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj)) {
      const sanitizedKey = this.sanitizeText(key);
      if (typeof value === 'string') {
        sanitized[sanitizedKey] = this.sanitizeText(value);
      } else if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
        sanitized[sanitizedKey] = this.sanitizeObject(value as Record<string, unknown>);
      } else if (Array.isArray(value)) {
        sanitized[sanitizedKey] = value.map((item) =>
          typeof item === 'string'
            ? this.sanitizeText(item)
            : typeof item === 'object' && item !== null
              ? this.sanitizeObject(item as Record<string, unknown>)
              : item,
        );
      } else {
        sanitized[sanitizedKey] = value;
      }
    }
    return sanitized;
  }

  buildContext(
    incident: {
      id: string;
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
    },
    events: Array<{
      eventType: string;
      title: string;
      timestamp: Date;
      data?: Record<string, unknown>;
    }>,
    metrics: Array<{
      metricName: string;
      value: number;
      timestamp: Date;
      tags?: Record<string, string>;
    }>,
    traces?: Array<{
      traceId: string;
      spanId?: string;
      eventType: string;
      title: string;
      timestamp: Date;
    }>,
    relatedIncidents?: Array<{
      incidentId: string;
      title: string;
      status: string;
      severity: string;
      similarity: number;
    }>,
    deployments?: Array<{
      version: string;
      deployedAt: Date;
      author?: string;
    }>,
    infrastructure?: Array<{
      component: string;
      status: string;
      details?: Record<string, unknown>;
    }>,
  ): AIContext {
    // Sanitize all data
    const sanitizedEvents = events.map((e) => ({
      eventType: e.eventType,
      title: this.sanitizeText(e.title),
      timestamp: e.timestamp,
      data: e.data ? this.sanitizeObject(e.data as Record<string, unknown>) : undefined,
    }));

    const sanitizedTraces = traces?.map((t) => ({
      traceId: t.traceId,
      spanId: t.spanId,
      eventType: t.eventType,
      title: this.sanitizeText(t.title),
      timestamp: t.timestamp,
    }));

    const sanitizedRelatedIncidents = relatedIncidents?.map((i) => ({
      incidentId: i.incidentId,
      title: this.sanitizeText(i.title),
      status: i.status,
      severity: i.severity,
      similarity: i.similarity,
    }));

    const sanitizedDeployments = deployments?.map((d) => ({
      version: d.version,
      deployedAt: d.deployedAt,
      author: d.author ? this.sanitizeText(d.author) : undefined,
    }));

    const sanitizedInfrastructure = infrastructure?.map((i) => ({
      component: this.sanitizeText(i.component),
      status: i.status,
      details: i.details ? this.sanitizeObject(i.details) : undefined,
    }));

    const context: AIContext = {
      incidentId: incident.id,
      applicationId: incident.applicationId,
      instanceId: incident.instanceId,
      title: this.sanitizeText(incident.title),
      description: incident.description ? this.sanitizeText(incident.description) : undefined,
      severity: incident.severity,
      status: incident.status,
      traceId: incident.traceId,
      fingerprint: incident.fingerprint,
      firstSeenAt: incident.firstSeenAt,
      lastSeenAt: incident.lastSeenAt,
      occurrenceCount: incident.occurrenceCount,
      recentEvents: sanitizedEvents,
      recentMetrics: metrics.map((m) => ({
        metricName: m.metricName,
        value: m.value,
        timestamp: m.timestamp,
        tags: m.tags as Record<string, string> | undefined,
      })),
      relatedTraces: sanitizedTraces,
      relatedIncidents: sanitizedRelatedIncidents,
      recentDeployments: sanitizedDeployments,
      infrastructureHealth: sanitizedInfrastructure,
    };

    return context;
  }

  summarizeMetrics(
    metrics: Array<{ metricName: string; value: number; timestamp: Date }>,
    maxPointsPerMetric: number = 10,
  ): Array<{
    metricName: string;
    avg: number;
    min: number;
    max: number;
    latest: number;
    trend: 'increasing' | 'decreasing' | 'stable';
  }> {
    const byMetric = new Map<string, Array<{ value: number; timestamp: Date }>>();

    for (const m of metrics) {
      if (!byMetric.has(m.metricName)) {
        byMetric.set(m.metricName, []);
      }
      byMetric.get(m.metricName)!.push({ value: m.value, timestamp: m.timestamp });
    }

    const result = [];
    for (const [metricName, points] of byMetric) {
      const sorted = points.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
      const recent = sorted.slice(-maxPointsPerMetric);
      const values = recent.map((p) => p.value);
      const avg = values.reduce((a, b) => a + b, 0) / values.length;
      const min = Math.min(...values);
      const max = Math.max(...values);
      const latest = values[values.length - 1];

      let trend: 'increasing' | 'decreasing' | 'stable' = 'stable';
      if (values.length >= 2) {
        const firstHalf = values.slice(0, Math.floor(values.length / 2));
        const secondHalf = values.slice(Math.floor(values.length / 2));
        const firstAvg = firstHalf.reduce((a, b) => a + b, 0) / firstHalf.length;
        const secondAvg = secondHalf.reduce((a, b) => a + b, 0) / secondHalf.length;
        const change = (secondAvg - firstAvg) / firstAvg;
        if (change > 0.1) trend = 'increasing';
        else if (change < -0.1) trend = 'decreasing';
      }

      result.push({
        metricName,
        avg: Math.round(avg * 100) / 100,
        min: Math.round(min * 100) / 100,
        max: Math.round(max * 100) / 100,
        latest: Math.round(latest * 100) / 100,
        trend,
      });
    }

    return result;
  }

  estimateContextSize(context: AIContext): number {
    return JSON.stringify(context).length;
  }

  truncateContext(context: AIContext, maxSize: number): AIContext {
    let truncated = { ...context };

    // Reduce events first
    if (this.estimateContextSize(truncated) > maxSize) {
      truncated.recentEvents = truncated.recentEvents.slice(0, Math.floor(truncated.recentEvents.length / 2));
    }

    // Reduce metrics
    if (this.estimateContextSize(truncated) > maxSize) {
      truncated.recentMetrics = truncated.recentMetrics?.slice(0, 20);
    }

    // Reduce traces
    if (this.estimateContextSize(truncated) > maxSize) {
      truncated.relatedTraces = truncated.relatedTraces?.slice(0, 10);
    }

    // Remove related incidents
    if (this.estimateContextSize(truncated) > maxSize) {
      truncated.relatedIncidents = undefined;
    }

    // Remove infrastructure health
    if (this.estimateContextSize(truncated) > maxSize) {
      truncated.infrastructureHealth = undefined;
    }

    // Remove deployments
    if (this.estimateContextSize(truncated) > maxSize) {
      truncated.recentDeployments = undefined;
    }

    return truncated;
  }

  generateCacheKey(context: AIContext): string {
    const hashInput = {
      incidentId: context.incidentId,
      title: context.title,
      severity: context.severity,
      eventCount: context.recentEvents.length,
      metricCount: context.recentMetrics?.length,
      traceCount: context.relatedTraces?.length,
    };
    const str = JSON.stringify(hashInput);

    // Simple hash
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash = hash & hash;
    }
    return `ai_diag_${Math.abs(hash).toString(16)}`;
  }
}
