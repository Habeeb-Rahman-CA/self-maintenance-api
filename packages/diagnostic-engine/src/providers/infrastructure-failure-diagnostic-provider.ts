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
export class InfrastructureFailureDiagnosticProvider extends BaseDiagnosticProvider {
  private readonly logger = new Logger(InfrastructureFailureDiagnosticProvider.name);

  readonly category: DiagnosticCategory = 'infrastructure_failure';
  readonly name = 'Infrastructure Failure Diagnostic Provider';

  evaluateSupports(context: IncidentContext): boolean {
    const hasInfraEvent = context.recentEvents.some(
      (e) =>
        e.eventType?.toLowerCase().includes('infrastructure') ||
        e.title?.toLowerCase().includes('container') ||
        e.title?.toLowerCase().includes('pod') ||
        e.title?.toLowerCase().includes('node') ||
        e.title?.toLowerCase().includes('instance') ||
        e.title?.toLowerCase().includes('unhealthy'),
    );

    const titleMatches =
      context.title.toLowerCase().includes('infrastructure') ||
      context.title.toLowerCase().includes('container') ||
      context.title.toLowerCase().includes('pod') ||
      context.title.toLowerCase().includes('node') ||
      context.title.toLowerCase().includes('unhealthy') ||
      context.title.toLowerCase().includes('instance');

    return hasInfraEvent || titleMatches;
  }

  async investigate(context: IncidentContext): Promise<DiagnosticResult> {
    const evidence: DiagnosticEvidenceItem[] = [];
    let rootCause = 'Infrastructure issues detected without clear root cause';
    let confidence: DiagnosticConfidence = 'low';

    // Check for unhealthy instance events
    const unhealthyEvents = context.recentEvents.filter(
      (e) =>
        e.title?.toLowerCase().includes('unhealthy') ||
        e.title?.toLowerCase().includes('down') ||
        e.title?.toLowerCase().includes('unreachable'),
    );

    if (unhealthyEvents.length > 0) {
      evidence.push(
        this.createEvidence(
          'infrastructure',
          'Unhealthy infrastructure components',
          {
            unhealthyCount: unhealthyEvents.length,
            events: unhealthyEvents.slice(0, 5).map((e) => ({
              title: e.title,
              timestamp: e.timestamp,
            })),
          },
          `Found ${unhealthyEvents.length} unhealthy infrastructure events`,
          'critical',
        ),
      );

      rootCause = 'Infrastructure component failure';
      confidence = 'high';
    }

    // Check runtime metrics for resource exhaustion
    const cpuMetrics = context.recentMetrics?.filter(
      (m) => m.metricName.includes('cpu'),
    );

    if (cpuMetrics && cpuMetrics.length > 0) {
      const avgCpu =
        cpuMetrics.reduce((sum, m) => sum + m.value, 0) / cpuMetrics.length;

      evidence.push(
        this.createEvidence(
          'runtime',
          'CPU utilization',
          {
            averageCpuPercent: avgCpu,
            threshold: 90,
          },
          `Average CPU: ${avgCpu.toFixed(2)}%`,
          avgCpu > 95 ? 'critical' : 'high',
        ),
      );

      if (avgCpu > 95 && confidence !== 'high') {
        rootCause = 'CPU exhaustion on host';
        confidence = 'high';
      } else if (avgCpu > 85 && confidence === 'low') {
        rootCause = 'High CPU utilization';
        confidence = 'medium';
      }
    }

    const memoryMetrics = context.recentMetrics?.filter(
      (m) => m.metricName.includes('memory'),
    );

    if (memoryMetrics && memoryMetrics.length > 0) {
      const avgMemory =
        memoryMetrics.reduce((sum, m) => sum + m.value, 0) /
        memoryMetrics.length;

      evidence.push(
        this.createEvidence(
          'runtime',
          'Memory utilization',
          {
            averageMemoryPercent: avgMemory,
            threshold: 90,
          },
          `Average memory: ${avgMemory.toFixed(2)}%`,
          avgMemory > 95 ? 'critical' : 'high',
        ),
      );

      if (avgMemory > 95 && confidence !== 'high') {
        rootCause = 'Memory exhaustion on host';
        confidence = 'high';
      }
    }

    const recommendations: DiagnosticRecommendation[] = [
      this.createRecommendation(
        'Check infrastructure health',
        'Verify container/pod/node status in your orchestration platform',
        'high',
      ),
      this.createRecommendation(
        'Review resource limits',
        'Check if resource limits are too restrictive',
        'medium',
      ),
      this.createRecommendation(
        'Restart unhealthy components',
        'Restart containers or nodes that are unhealthy',
        'high',
        true,
      ),
      this.createRecommendation(
        'Scale infrastructure',
        'Add more nodes or increase instance sizes',
        'medium',
      ),
    ];

    return this.buildResult(rootCause, confidence, evidence, recommendations, true);
  }
}
