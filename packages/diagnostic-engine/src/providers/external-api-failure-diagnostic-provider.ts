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
export class ExternalApiFailureDiagnosticProvider extends BaseDiagnosticProvider {
  private readonly logger = new Logger(ExternalApiFailureDiagnosticProvider.name);

  readonly category: DiagnosticCategory = 'external_api_failure';
  readonly name = 'External API Failure Diagnostic Provider';

  evaluateSupports(context: IncidentContext): boolean {
    const hasExternalEvent = context.recentEvents.some(
      (e) =>
        e.title?.toLowerCase().includes('external') ||
        e.title?.toLowerCase().includes('api') ||
        (e.data as Record<string, unknown>)?.['errorMessage']?.toString()?.toLowerCase().includes('external') ||
        (e.data as Record<string, unknown>)?.['errorMessage']?.toString()?.toLowerCase().includes('upstream') ||
        (e.data as Record<string, unknown>)?.['errorMessage']?.toString()?.toLowerCase().includes('third.party'),
    );

    const titleMatches =
      context.title.toLowerCase().includes('external') ||
      context.title.toLowerCase().includes('third.party') ||
      context.title.toLowerCase().includes('upstream');

    return hasExternalEvent || titleMatches;
  }

  async investigate(context: IncidentContext): Promise<DiagnosticResult> {
    const evidence: DiagnosticEvidenceItem[] = [];
    let rootCause = 'External API issues detected without clear root cause';
    let confidence: DiagnosticConfidence = 'low';

    const externalErrorEvents = context.recentEvents.filter(
      (e) =>
        e.title?.toLowerCase().includes('external') ||
        (e.data as Record<string, unknown>)?.['errorMessage']?.toString()?.toLowerCase().includes('external') ||
        (e.data as Record<string, unknown>)?.['errorMessage']?.toString()?.toLowerCase().includes('upstream'),
    );

    if (externalErrorEvents.length > 0) {
      evidence.push(
        this.createEvidence(
          'external_api',
          'External API error events',
          {
            errorCount: externalErrorEvents.length,
            events: externalErrorEvents.slice(0, 5).map((e) => ({
              title: e.title,
              timestamp: e.timestamp,
              error: (e.data as Record<string, unknown>)?.['errorMessage'],
            })),
          },
          `Found ${externalErrorEvents.length} external API error events`,
          'high',
        ),
      );

      rootCause = 'External service dependency failures';
      confidence = 'medium';
    }

    // Look for 502/503/504 errors which often indicate upstream issues
    const upstreamErrorEvents = context.recentEvents.filter(
      (e) => {
        const statusCode = (e.data as Record<string, unknown>)?.['statusCode'];
        return statusCode === 502 || statusCode === 503 || statusCode === 504;
      },
    );

    if (upstreamErrorEvents.length > 0) {
      evidence.push(
        this.createEvidence(
          'traces',
          'Upstream server errors',
          {
            errorCount: upstreamErrorEvents.length,
            statusCodes: upstreamErrorEvents.map((e) => (e.data as Record<string, unknown>)?.['statusCode']),
          },
          `Found ${upstreamErrorEvents.length} upstream server error responses`,
          'high',
        ),
      );

      if ((confidence as DiagnosticConfidence) !== 'high') {
        rootCause = 'Upstream service returning errors';
        confidence = 'medium';
      }
    }

    const recommendations: DiagnosticRecommendation[] = [
      this.createRecommendation(
        'Check external service status',
        'Verify the status of external APIs your application depends on',
        'high',
      ),
      this.createRecommendation(
        'Review circuit breaker configuration',
        'Ensure circuit breakers are properly configured for external calls',
        'medium',
      ),
      this.createRecommendation(
        'Implement retry logic',
        'Add exponential backoff retries for external API calls',
        'medium',
      ),
      this.createRecommendation(
        'Add fallback behavior',
        'Implement graceful degradation when external services are unavailable',
        'low',
      ),
    ];

    return this.buildResult(rootCause, confidence, evidence, recommendations, false);
  }
}
