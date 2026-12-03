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
export class HttpErrorDiagnosticProvider extends BaseDiagnosticProvider {
  private readonly logger = new Logger(HttpErrorDiagnosticProvider.name);

  readonly category: DiagnosticCategory = 'http_error';
  readonly name = 'HTTP Error Diagnostic Provider';

  evaluateSupports(context: IncidentContext): boolean {
    const hasHttpErrorEvent = context.recentEvents.some(
      (e) =>
        e.eventType === 'http_error' ||
        e.eventType === 'exception' ||
        e.title?.toLowerCase().includes('http') ||
        e.title?.toLowerCase().includes('error'),
    );

    const hasHighErrorRate = context.recentMetrics?.some(
      (m) => m.metricName.includes('http_error') && m.value > 5,
    );

    const titleMatches =
      context.title.toLowerCase().includes('http') ||
      context.title.toLowerCase().includes('error') ||
      context.title.toLowerCase().includes('500') ||
      context.title.toLowerCase().includes('502') ||
      context.title.toLowerCase().includes('503');

    return hasHttpErrorEvent || hasHighErrorRate || titleMatches;
  }

  async investigate(context: IncidentContext): Promise<DiagnosticResult> {
    const evidence: DiagnosticEvidenceItem[] = [];
    let rootCause = 'HTTP errors detected without clear root cause';
    let confidence: DiagnosticConfidence = 'low';

    // Look for error rate spikes
    const errorEvents = context.recentEvents.filter(
      (e) => e.eventType === 'http_error',
    );

    if (errorEvents.length > 0) {
      evidence.push(
        this.createEvidence(
          'traces',
          'HTTP error events detected',
          {
            errorCount: errorEvents.length,
            errorEvents: errorEvents.slice(0, 10).map((e) => ({
              title: e.title,
              timestamp: e.timestamp,
              data: e.data,
            })),
          },
          `Found ${errorEvents.length} HTTP error events in the incident window`,
          'high',
        ),
      );
    }

    // Look for metrics indicating error rate
    const errorRateMetrics = context.recentMetrics?.filter(
      (m) => m.metricName.includes('http_error_rate'),
    );

    if (errorRateMetrics && errorRateMetrics.length > 0) {
      const avgErrorRate =
        errorRateMetrics.reduce((sum, m) => sum + m.value, 0) /
        errorRateMetrics.length;

      evidence.push(
        this.createEvidence(
          'metrics',
          'HTTP error rate analysis',
          {
            averageErrorRate: avgErrorRate,
            sampleCount: errorRateMetrics.length,
            threshold: 5,
          },
          `Average HTTP error rate: ${avgErrorRate.toFixed(2)}%`,
          avgErrorRate > 10 ? 'critical' : 'high',
        ),
      );

      if (avgErrorRate > 10) {
        rootCause = 'High HTTP error rate indicates widespread endpoint failures';
        confidence = 'high';
      } else if (avgErrorRate > 5) {
        rootCause = 'Elevated HTTP error rate suggests intermittent failures';
        confidence = 'medium';
      }
    }

    // Look for timeout patterns
    const timeoutEvents = context.recentEvents.filter(
      (e) => e.title?.toLowerCase().includes('timeout'),
    );

    if (timeoutEvents.length > 0) {
      evidence.push(
        this.createEvidence(
          'traces',
          'Request timeouts detected',
          {
            timeoutCount: timeoutEvents.length,
          },
          `Found ${timeoutEvents.length} timeout events`,
          'high',
        ),
      );

      if (confidence === 'low') {
        rootCause = 'Request timeouts causing HTTP errors';
        confidence = 'medium';
      }
    }

    const recommendations: DiagnosticRecommendation[] = [
      this.createRecommendation(
        'Inspect application logs',
        'Review application error logs for stack traces and error details',
        'high',
      ),
      this.createRecommendation(
        'Check endpoint health',
        'Verify the affected endpoints are responding correctly',
        'medium',
      ),
      this.createRecommendation(
        'Review recent deployments',
        'Check if any recent code changes could have introduced errors',
        'medium',
        false,
      ),
    ];

    if (rootCause.includes('timeout')) {
      recommendations.push(
        this.createRecommendation(
          'Increase timeout values',
          'Review and potentially increase HTTP request timeout configurations',
          'medium',
        ),
      );
    }

    return this.buildResult(rootCause, confidence, evidence, recommendations, false);
  }
}
