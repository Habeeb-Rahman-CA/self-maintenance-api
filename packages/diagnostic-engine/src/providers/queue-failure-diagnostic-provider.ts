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
export class QueueFailureDiagnosticProvider extends BaseDiagnosticProvider {
  private readonly logger = new Logger(QueueFailureDiagnosticProvider.name);

  readonly category: DiagnosticCategory = 'queue_failure';
  readonly name = 'Queue Failure Diagnostic Provider';

  evaluateSupports(context: IncidentContext): boolean {
    const hasQueueEvent = context.recentEvents.some(
      (e) =>
        e.eventType?.toLowerCase().includes('queue') ||
        e.title?.toLowerCase().includes('queue') ||
        e.title?.toLowerCase().includes('bullmq') ||
        e.title?.toLowerCase().includes('job'),
    );

    const hasQueueMetric = context.recentMetrics?.some(
      (m) => m.metricName.includes('queue_'),
    );

    const titleMatches =
      context.title.toLowerCase().includes('queue') ||
      context.title.toLowerCase().includes('job') ||
      context.title.toLowerCase().includes('bullmq');

    return hasQueueEvent || hasQueueMetric || titleMatches;
  }

  async investigate(context: IncidentContext): Promise<DiagnosticResult> {
    const evidence: DiagnosticEvidenceItem[] = [];
    let rootCause = 'Queue issues detected without clear root cause';
    let confidence: DiagnosticConfidence = 'low';

    const waitingJobMetrics = context.recentMetrics?.filter(
      (m) => m.metricName.includes('waiting_jobs'),
    );

    if (waitingJobMetrics && waitingJobMetrics.length > 0) {
      const latestWaiting = waitingJobMetrics[waitingJobMetrics.length - 1].value;

      evidence.push(
        this.createEvidence(
          'queue',
          'Waiting jobs count',
          {
            waitingJobs: latestWaiting,
            threshold: 100,
          },
          `Waiting jobs: ${latestWaiting}`,
          latestWaiting > 500 ? 'critical' : 'high',
        ),
      );

      if (latestWaiting > 500) {
        rootCause = 'Queue consumer not processing jobs fast enough';
        confidence = 'high';
      } else if (latestWaiting > 100) {
        rootCause = 'Elevated queue waiting jobs';
        confidence = 'medium';
      }
    }

    const failedJobMetrics = context.recentMetrics?.filter(
      (m) => m.metricName.includes('failed_jobs'),
    );

    if (failedJobMetrics && failedJobMetrics.length > 0) {
      const latestFailed = failedJobMetrics[failedJobMetrics.length - 1].value;

      evidence.push(
        this.createEvidence(
          'queue',
          'Failed jobs count',
          {
            failedJobs: latestFailed,
            threshold: 10,
          },
          `Failed jobs: ${latestFailed}`,
          latestFailed > 50 ? 'critical' : 'high',
        ),
      );

      if (latestFailed > 10 && confidence !== 'high') {
        rootCause = 'Job processing failures';
        confidence = 'medium';
      }
    }

    const queueErrorEvents = context.recentEvents.filter(
      (e) =>
        (e.data as Record<string, unknown>)?.['errorMessage']?.toString()?.toLowerCase().includes('queue') ||
        (e.data as Record<string, unknown>)?.['errorMessage']?.toString()?.toLowerCase().includes('bullmq') ||
        e.title?.toLowerCase().includes('queue') ||
        e.title?.toLowerCase().includes('job'),
    );

    if (queueErrorEvents.length > 0) {
      evidence.push(
        this.createEvidence(
          'logs',
          'Queue processing errors',
          {
            errorCount: queueErrorEvents.length,
            events: queueErrorEvents.slice(0, 5).map((e) => ({
              title: e.title,
              timestamp: e.timestamp,
            })),
          },
          `Found ${queueErrorEvents.length} queue error events`,
          'critical',
        ),
      );

      if (confidence !== 'high') {
        rootCause = 'Queue worker failures';
        confidence = 'medium';
      }
    }

    const recommendations: DiagnosticRecommendation[] = [
      this.createRecommendation(
        'Inspect queue workers',
        'Check if queue workers are running and processing jobs',
        'high',
      ),
      this.createRecommendation(
        'Review job processor logic',
        'Check for errors in job processing code',
        'high',
      ),
      this.createRecommendation(
        'Scale queue consumers',
        'Increase the number of concurrent job processors',
        'medium',
      ),
      this.createRecommendation(
        'Clear stalled jobs',
        'Identify and remove stalled or dead-lettered jobs',
        'medium',
        true,
      ),
    ];

    return this.buildResult(rootCause, confidence, evidence, recommendations, true);
  }
}
