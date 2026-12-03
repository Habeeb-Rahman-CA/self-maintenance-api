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
export class PerformanceDegradationDiagnosticProvider extends BaseDiagnosticProvider {
  private readonly logger = new Logger(PerformanceDegradationDiagnosticProvider.name);

  readonly category: DiagnosticCategory = 'performance_degradation';
  readonly name = 'Performance Degradation Diagnostic Provider';

  evaluateSupports(context: IncidentContext): boolean {
    const hasPerfEvent = context.recentEvents.some(
      (e) =>
        e.eventType?.toLowerCase().includes('slow') ||
        e.title?.toLowerCase().includes('slow') ||
        e.title?.toLowerCase().includes('latency') ||
        e.title?.toLowerCase().includes('performance'),
    );

    const hasLatencyMetric = context.recentMetrics?.some(
      (m) =>
        m.metricName.includes('response_time') ||
        m.metricName.includes('latency') ||
        m.metricName.includes('duration'),
    );

    const titleMatches =
      context.title.toLowerCase().includes('slow') ||
      context.title.toLowerCase().includes('latency') ||
      context.title.toLowerCase().includes('performance') ||
      context.title.toLowerCase().includes('degradation');

    return hasPerfEvent || hasLatencyMetric || titleMatches;
  }

  async investigate(context: IncidentContext): Promise<DiagnosticResult> {
    const evidence: DiagnosticEvidenceItem[] = [];
    let rootCause = 'Performance degradation detected without clear root cause';
    let confidence: DiagnosticConfidence = 'low';

    // Check response time metrics
    const responseTimeMetrics = context.recentMetrics?.filter(
      (m) => m.metricName.includes('response_time'),
    );

    if (responseTimeMetrics && responseTimeMetrics.length > 0) {
      const avgResponseTime =
        responseTimeMetrics.reduce((sum, m) => sum + m.value, 0) /
        responseTimeMetrics.length;

      evidence.push(
        this.createEvidence(
          'metrics',
          'Response time analysis',
          {
            averageResponseTimeMs: avgResponseTime,
            threshold: 2000,
            sampleCount: responseTimeMetrics.length,
          },
          `Average response time: ${avgResponseTime.toFixed(2)}ms`,
          avgResponseTime > 5000 ? 'critical' : 'high',
        ),
      );

      if (avgResponseTime > 5000) {
        rootCause = 'Severe response time degradation';
        confidence = 'high';
      } else if (avgResponseTime > 2000) {
        rootCause = 'Elevated response times';
        confidence = 'medium';
      }
    }

    // Check event loop lag
    const eventLoopMetrics = context.recentMetrics?.filter(
      (m) => m.metricName.includes('event_loop'),
    );

    if (eventLoopMetrics && eventLoopMetrics.length > 0) {
      const avgLag =
        eventLoopMetrics.reduce((sum, m) => sum + m.value, 0) /
        eventLoopMetrics.length;

      evidence.push(
        this.createEvidence(
          'runtime',
          'Event loop lag',
          {
            averageLagMs: avgLag,
            threshold: 100,
            sampleCount: eventLoopMetrics.length,
          },
          `Average event loop lag: ${avgLag.toFixed(2)}ms`,
          avgLag > 500 ? 'critical' : 'high',
        ),
      );

      if (avgLag > 100 && confidence !== 'high') {
        rootCause = 'Event loop lag causing performance degradation';
        confidence = 'medium';
      }
    }

    // Check memory/CPU metrics
    const resourceMetrics = context.recentMetrics?.filter(
      (m) =>
        m.metricName.includes('memory') ||
        m.metricName.includes('cpu') ||
        m.metricName.includes('utilization'),
    );

    if (resourceMetrics && resourceMetrics.length > 0) {
      const highUtilMetrics = resourceMetrics.filter((m) => m.value > 85);

      if (highUtilMetrics.length > 0) {
        evidence.push(
          this.createEvidence(
            'runtime',
            'High resource utilization',
            {
              highUtilizationMetrics: highUtilMetrics.map((m) => ({
                metric: m.metricName,
                value: m.value,
              })),
            },
            `${highUtilMetrics.length} metrics above 85% utilization`,
            'high',
          ),
        );

        if (confidence !== 'high') {
          rootCause = 'Resource exhaustion causing performance degradation';
          confidence = 'medium';
        }
      }
    }

    const recommendations: DiagnosticRecommendation[] = [
      this.createRecommendation(
        'Profile application code',
        'Identify slow code paths and optimize performance',
        'high',
      ),
      this.createRecommendation(
        'Review recent deployments',
        'Check if any recent changes introduced performance regressions',
        'medium',
        false,
      ),
      this.createRecommendation(
        'Scale application resources',
        'Consider increasing CPU or memory allocation',
        'medium',
      ),
      this.createRecommendation(
        'Implement caching',
        'Add caching for frequently accessed data',
        'low',
      ),
    ];

    return this.buildResult(rootCause, confidence, evidence, recommendations, false);
  }
}
