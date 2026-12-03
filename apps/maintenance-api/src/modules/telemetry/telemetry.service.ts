import {
  Injectable,
  Logger,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { Prisma, Incident } from '@prisma/client';
import {
  TelemetryBatchInput,
  NormalizedEvent,
  IngestionResult,
  SamplingDecision,
} from './telemetry.types';

const MAX_EVENTS_PER_BATCH = 1000;

@Injectable()
export class TelemetryIngestionService {
  private readonly logger = new Logger(TelemetryIngestionService.name);

  constructor(private readonly prisma: PrismaService) {}

  async ingestBatch(
    applicationId: string,
    instanceId: string,
    batch: TelemetryBatchInput,
  ): Promise<IngestionResult> {
    const errors: IngestionResult['errors'] = [];
    const normalizedEvents: NormalizedEvent[] = [];
    let accepted = 0;
    let rejected = 0;

    if (batch.events.length > MAX_EVENTS_PER_BATCH) {
      throw new BadRequestException(
        `Batch exceeds maximum of ${MAX_EVENTS_PER_BATCH} events`,
      );
    }

    for (let i = 0; i < batch.events.length; i++) {
      const rawEvent = batch.events[i];
      const normalized = this.normalizeEvent(rawEvent);
      const sampling = this.shouldSample(normalized);

      if (!sampling.sample) {
        rejected++;
        continue;
      }

      if (!this.validateEvent(normalized)) {
        errors.push({
          index: i,
          code: 'invalid_event',
          message: 'Event failed validation',
        });
        rejected++;
        continue;
      }

      normalizedEvents.push(normalized);
      accepted++;
    }

    // Persist accepted events to database
    if (normalizedEvents.length > 0) {
      await this.persistEvents(applicationId, instanceId, normalizedEvents);
    }

    return { accepted, rejected, errors };
  }

  private normalizeEvent(event: any): NormalizedEvent {
    const timestamp = new Date(event.timestamp);

    return {
      eventType: event.eventType,
      timestamp: isNaN(timestamp.getTime()) ? new Date() : timestamp,
      traceId: event.traceId,
      spanId: event.spanId,
      parentSpanId: event.parentSpanId,
      data: event.data ?? {},
    };
  }

  private validateEvent(event: NormalizedEvent): boolean {
    if (!event.eventType || typeof event.eventType !== 'string') {
      return false;
    }
    if (!event.timestamp || isNaN(event.timestamp.getTime())) {
      return false;
    }
    return true;
  }

  private shouldSample(event: NormalizedEvent): SamplingDecision {
    if (
      event.eventType === 'exception' ||
      event.eventType === 'http_error' ||
      event.eventType === 'health_check'
    ) {
      return { sample: true, reason: 'always_sample' };
    }

    if (event.eventType === 'runtime_metric') {
      return { sample: Math.random() < 0.1, reason: 'metric_sampling' };
    }

    if (event.eventType === 'http_request') {
      return { sample: Math.random() < 0.2, reason: 'request_sampling' };
    }

    return { sample: true, reason: 'default' };
  }

  private async persistEvents(
    applicationId: string,
    instanceId: string,
    events: NormalizedEvent[],
  ): Promise<void> {
    let appInstance = await this.prisma.applicationInstance.findFirst({
      where: {
        applicationId,
        instanceId,
      },
    });

    if (!appInstance) {
      await this.prisma.application.findUnique({
        where: { id: applicationId },
      });
    }

    const traceGroups = new Map<string, NormalizedEvent[]>();
    for (const event of events) {
      const traceId = event.traceId ?? 'no-trace';
      if (!traceGroups.has(traceId)) {
        traceGroups.set(traceId, []);
      }
      traceGroups.get(traceId)!.push(event);
    }

    for (const [traceId, traceEvents] of traceGroups) {
      const hasError = traceEvents.some(
        (e) => e.eventType === 'exception' || e.eventType === 'http_error',
      );

      let incidentId: string | undefined;
      if (hasError && traceId !== 'no-trace') {
        const incident = await this.createOrUpdateIncident(
          applicationId,
          appInstance?.id,
          traceId,
          traceEvents,
        );
        if (incident) {
          incidentId = incident.id;
        }
      }

      for (const event of traceEvents) {
        await this.prisma.incidentEvent.create({
          data: {
            incidentId,
            traceId: event.traceId,
            spanId: event.spanId,
            parentSpanId: event.parentSpanId,
            eventType: event.eventType,
            title: this.generateEventTitle(event),
            description: JSON.stringify(event.data),
            timestamp: event.timestamp,
            metadata: event.data as Prisma.InputJsonValue,
          } as any,
        });
      }
    }
  }

  private async createOrUpdateIncident(
    applicationId: string,
    instanceId: string | undefined,
    traceId: string,
    events: NormalizedEvent[],
  ) {
    const errorEvent = events.find(
      (e) => e.eventType === 'exception' || e.eventType === 'http_error',
    );

    if (!errorEvent) {
      return null;
    }

    const existing = await this.prisma.incident.findFirst({
      where: { traceId },
    });

    if (existing) {
      const metadata = existing.metadata as Record<string, unknown> | null;
      return this.prisma.incident.update({
        where: { id: existing.id },
        data: {
          status:
            existing.status === 'resolved' ? 'reopened' : existing.status,
          metadata: {
            ...(metadata ?? {}),
            lastEventAt: new Date().toISOString(),
            eventCount: ((metadata?.eventCount as number) ?? 0) + 1,
          } as Prisma.InputJsonValue,
        },
      });
    }

    const severity =
      errorEvent.eventType === 'exception' ? 'high' : 'medium';
    const title = this.generateEventTitle(errorEvent);

    return this.prisma.incident.create({
      data: {
        applicationId,
        instanceId,
        traceId,
        title,
        description: `Incident detected from trace ${traceId}`,
        severity,
        status: 'open',
        source: 'sdk',
        firstSeenAt: errorEvent.timestamp,
        lastSeenAt: errorEvent.timestamp,
        metadata: {
          traceId,
          spanId: errorEvent.spanId,
          initialEventType: errorEvent.eventType,
        } as Prisma.InputJsonValue,
      },
    });
  }

  private generateEventTitle(event: NormalizedEvent): string {
    switch (event.eventType) {
      case 'http_request':
        return `HTTP ${(event.data as any).method} ${(event.data as any).url}`;
      case 'http_error':
        return `HTTP Error ${(event.data as any).statusCode} ${(event.data as any).method} ${(event.data as any).url}`;
      case 'exception':
        return `Exception: ${(event.data as any).errorName}: ${(event.data as any).errorMessage}`;
      case 'health_check':
        return 'Health check';
      case 'runtime_metric':
        return `Runtime metric: ${Object.keys(event.data).join(', ')}`;
      default:
        return `Event: ${event.eventType}`;
    }
  }
}
