import { Injectable, Logger } from '@nestjs/common';
import { BaseDiagnosticProvider } from './base-diagnostic-provider';
import {
  IncidentContext,
  DiagnosticResult,
  DiagnosticEvidenceItem,
  DiagnosticRecommendation,
  DiagnosticCategory,
  DiagnosticConfidence,
} from '../types';

@Injectable()
export class DatabaseFailureDiagnosticProvider extends BaseDiagnosticProvider {
  private readonly logger = new Logger(DatabaseFailureDiagnosticProvider.name);

  readonly category: DiagnosticCategory = 'database_failure';
  readonly name = 'Database Failure Diagnostic Provider';

  evaluateSupports(context: IncidentContext): boolean {
    const hasDbEvent = context.recentEvents.some(
      (e) =>
        e.eventType?.toLowerCase().includes('db') ||
        e.title?.toLowerCase().includes('database') ||
        e.title?.toLowerCase().includes('connection') ||
        e.title?.toLowerCase().includes('postgres') ||
        e.title?.toLowerCase().includes('query'),
    );

    const hasDbMetric = context.recentMetrics?.some(
      (m) =>
        m.metricName.includes('db_') ||
        m.metricName.includes('connection') ||
        m.metricName.includes('query_latency'),
    );

    const titleMatches =
      context.title.toLowerCase().includes('database') ||
      context.title.toLowerCase().includes('connection') ||
      context.title.toLowerCase().includes('postgres') ||
      context.title.toLowerCase().includes('db');

    return hasDbEvent || hasDbMetric || titleMatches;
  }

  async investigate(context: IncidentContext): Promise<DiagnosticResult> {
    const evidence: DiagnosticEvidenceItem[] = [];
    let rootCause = 'Database issues detected without clear root cause';
    let confidence: DiagnosticConfidence = 'low';

    // Check connection pool metrics
    const connMetrics = context.recentMetrics?.filter(
      (m) =>
        m.metricName.includes('connection') ||
        m.metricName.includes('pool_utilization'),
    );

    if (connMetrics && connMetrics.length > 0) {
      const avgConnUtil =
        connMetrics.reduce((sum, m) => sum + m.value, 0) /
        connMetrics.length;

      evidence.push(
        this.createEvidence(
          'database',
          'Database connection pool utilization',
          {
            averageUtilization: avgConnUtil,
            threshold: 85,
            sampleCount: connMetrics.length,
          },
          `Average connection pool utilization: ${avgConnUtil.toFixed(2)}%`,
          avgConnUtil > 90 ? 'critical' : 'high',
        ),
      );

      if (avgConnUtil > 90) {
        rootCause = 'Database connection pool exhaustion';
        confidence = 'high';
      } else if (avgConnUtil > 80) {
        rootCause = 'Elevated database connection pool utilization';
        confidence = 'medium';
      }
    }

    // Check query latency
    const queryLatencyMetrics = context.recentMetrics?.filter(
      (m) => m.metricName.includes('query_latency'),
    );

    if (queryLatencyMetrics && queryLatencyMetrics.length > 0) {
      const avgLatency =
        queryLatencyMetrics.reduce((sum, m) => sum + m.value, 0) /
        queryLatencyMetrics.length;

      evidence.push(
        this.createEvidence(
          'database',
          'Database query latency',
          {
            averageLatencyMs: avgLatency,
            threshold: 500,
            sampleCount: queryLatencyMetrics.length,
          },
          `Average query latency: ${avgLatency.toFixed(2)}ms`,
          avgLatency > 1000 ? 'critical' : 'high',
        ),
      );

      if (avgLatency > 1000 && confidence !== 'high') {
        rootCause = 'Slow database queries causing timeouts';
        confidence = 'medium';
      }
    }

    // Check for connection errors in events
    const connErrorEvents = context.recentEvents.filter(
      (e) =>
        e.title?.toLowerCase().includes('connection') ||
        e.title?.toLowerCase().includes('pool') ||
        (e.data as Record<string, unknown>)?.['errorMessage']?.toString()?.toLowerCase().includes('connection'),
    );

    if (connErrorEvents.length > 0) {
      evidence.push(
        this.createEvidence(
          'logs',
          'Database connection errors',
          {
            errorCount: connErrorEvents.length,
            events: connErrorEvents.slice(0, 5).map((e) => ({
              title: e.title,
              timestamp: e.timestamp,
            })),
          },
          `Found ${connErrorEvents.length} database connection error events`,
          'critical',
        ),
      );

      if (confidence !== 'high') {
        rootCause = 'Database connection failures';
        confidence = 'high';
      }
    }

    const recommendations: DiagnosticRecommendation[] = [
      this.createRecommendation(
        'Inspect connection pool usage',
        'Review database connection pool configuration and current usage',
        'high',
      ),
      this.createRecommendation(
        'Check for connection leaks',
        'Review application code for connections not being properly released',
        'high',
      ),
      this.createRecommendation(
        'Analyze slow queries',
        'Identify and optimize slow-running database queries',
        'medium',
      ),
      this.createRecommendation(
        'Scale database connections',
        'Consider increasing the maximum connection pool size',
        'medium',
      ),
    ];

    if (rootCause.includes('exhaustion')) {
      recommendations.push(
        this.createRecommendation(
          'Implement connection pooling limits',
          'Set maximum connection limits and implement connection recycling',
          'high',
          false,
        ),
      );
    }

    return this.buildResult(rootCause, confidence, evidence, recommendations, true);
  }
}
