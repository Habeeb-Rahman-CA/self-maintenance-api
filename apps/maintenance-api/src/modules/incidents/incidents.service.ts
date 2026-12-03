import {
  Injectable,
  Logger,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import {
  IncidentSeverity,
  IncidentStatus,
  IncidentInput,
  IncidentUpdateInput,
  IncidentTimelineInput,
  IncidentSummary,
  IncidentDetail,
  IncidentTimelineEntry,
  IncidentSource,
  TimelineEventType,
  CreateIncidentFromSignalInput,
  SignalGroupingResult,
  ErrorFingerprinter,
  DEFAULT_FINGERPRINT_OPTIONS,
} from '@bilet/incident-engine';

@Injectable()
export class IncidentsService {
  private readonly logger = new Logger(IncidentsService.name);
  private readonly fingerprinter = new ErrorFingerprinter(
    DEFAULT_FINGERPRINT_OPTIONS,
  );

  constructor(private readonly prisma: PrismaService) {}

  async createIncident(input: IncidentInput): Promise<IncidentSummary> {
    const incident = await this.prisma.incident.create({
      data: {
        applicationId: input.applicationId,
        instanceId: input.instanceId,
        traceId: input.traceId,
        fingerprint: input.fingerprint,
        title: input.title,
        description: input.description,
        severity: input.severity ?? 'medium',
        status: 'open',
        source: input.source ?? 'sdk',
        firstSeenAt: new Date(),
        lastSeenAt: new Date(),
        occurrenceCount: 1,
        metadata: (input.metadata ?? {}) as Prisma.InputJsonValue,
      },
      include: {
        application: true,
        instance: true,
      },
    });

    await this.addTimelineEvent({
      incidentId: incident.id,
      eventType: 'signal_detected',
      title: 'Incident created',
      description: `Incident "${incident.title}" detected from ${incident.source}`,
      actor: 'system',
      metadata: { source: incident.source, severity: incident.severity },
    });

    return this.mapToSummary(incident);
  }

  async createIncidentFromSignal(
    input: CreateIncidentFromSignalInput,
  ): Promise<SignalGroupingResult & { incident?: IncidentSummary }> {
    const existingFingerprint = await this.prisma.incidentFingerprint.findFirst({
      where: {
        applicationId: input.applicationId,
        fingerprint: input.fingerprint,
        isActive: true,
      },
      include: {
        incident: true,
      },
    });

    if (existingFingerprint?.incident) {
      const existingIncident = existingFingerprint.incident;

      if (existingIncident.status === 'closed' || existingIncident.status === 'resolved') {
        return await this.handleRecurrence(existingIncident, input);
      }

      await this.prisma.incident.update({
        where: { id: existingIncident.id },
        data: {
          lastSeenAt: new Date(),
          occurrenceCount: {
            increment: 1,
          },
          metadata: {
            ...(existingIncident.metadata as Record<string, unknown>),
            lastSignalAt: new Date().toISOString(),
          } as Prisma.InputJsonValue,
        },
      });

      await this.prisma.incidentFingerprint.update({
        where: { id: existingFingerprint.id },
        data: {
          count: { increment: 1 },
          lastSeen: new Date(),
        },
      });

      await this.addTimelineEvent({
        incidentId: existingIncident.id,
        eventType: 'signal_detected',
        title: 'Repeated signal detected',
        description: `Signal "${input.title}" matched existing incident`,
        actor: 'system',
        metadata: { fingerprint: input.fingerprint, signalData: input.signalData },
      });

      return {
        shouldCreateNew: false,
        existingIncidentId: existingIncident.id,
        fingerprintId: existingFingerprint.id,
        reason: 'Duplicate signal grouped with existing incident',
        incident: this.mapToSummary(
          await this.prisma.incident.findUnique({
            where: { id: existingIncident.id },
          })!,
        ),
      };
    }

    const fingerprintRecord = await this.prisma.incidentFingerprint.create({
      data: {
        applicationId: input.applicationId,
        fingerprint: input.fingerprint,
        title: input.title,
        message: input.description ?? '',
        count: 1,
        isActive: true,
      },
    });

    const incident = await this.createIncident({
      applicationId: input.applicationId,
      instanceId: input.instanceId,
      traceId: input.traceId,
      fingerprint: input.fingerprint,
      title: input.title,
      description: input.description,
      severity: input.severity,
      source: 'engine',
      metadata: input.signalData,
    });

    await this.prisma.incidentFingerprint.update({
      where: { id: fingerprintRecord.id },
      data: { incidentId: incident.id },
    });

    return {
      shouldCreateNew: true,
      fingerprintId: fingerprintRecord.id,
      reason: 'New incident created from signal',
      incident,
    };
  }

  private async handleRecurrence(
    previousIncident: any,
    input: CreateIncidentFromSignalInput,
  ): Promise<SignalGroupingResult & { incident?: IncidentSummary }> {
    const newIncident = await this.prisma.incident.create({
      data: {
        applicationId: input.applicationId,
        instanceId: input.instanceId,
        traceId: input.traceId,
        fingerprint: input.fingerprint,
        title: `Recurrence: ${input.title}`,
        description: `Recurrence of incident "${previousIncident.title}"`,
        severity: input.severity,
        status: 'open',
        source: 'engine',
        firstSeenAt: new Date(),
        lastSeenAt: new Date(),
        occurrenceCount: 1,
        metadata: {
          ...input.signalData,
          isRecurrence: true,
          previousIncidentId: previousIncident.id,
        } as Prisma.InputJsonValue,
      },
    });

    await this.prisma.incidentRecurrence.create({
      data: {
        incidentId: newIncident.id,
        previousIncidentId: previousIncident.id,
        recurrenceCount: 1,
      },
    });

    await this.addTimelineEvent({
      incidentId: newIncident.id,
      eventType: 'signal_detected',
      title: 'Recurring incident detected',
      description: `This incident is a recurrence of "${previousIncident.title}"`,
      actor: 'system',
      metadata: { previousIncidentId: previousIncident.id },
    });

    await this.addTimelineEvent({
      incidentId: previousIncident.id,
      eventType: 'note_added',
      title: 'Recurrence detected',
      description: `New incident "${newIncident.title}" is a recurrence of this incident`,
      actor: 'system',
      metadata: { recurrenceIncidentId: newIncident.id },
    });

    return {
      shouldCreateNew: true,
      reason: 'Recurring incident detected',
      incident: this.mapToSummary(
        await this.prisma.incident.findUnique({
          where: { id: newIncident.id },
        })!,
      ),
    };
  }

  async getIncident(id: string): Promise<IncidentDetail> {
    const incident = await this.prisma.incident.findUnique({
      where: { id },
      include: {
        application: true,
        instance: true,
        timeline: {
          orderBy: { timestamp: 'asc' },
        },
        errorGroups: {
          orderBy: { lastSeen: 'desc' },
        },
        recurrences: {
          include: {
            previousIncident: {
              select: { id: true, title: true },
            },
          },
        },
        events: {
          where: {
            traceId: {
              not: null,
            },
          },
          select: {
            traceId: true,
            spanId: true,
            eventType: true,
            title: true,
            timestamp: true,
          },
          orderBy: { timestamp: 'desc' },
          take: 20,
        },
      },
    });

    if (!incident) {
      throw new NotFoundException(`Incident ${id} not found`);
    }

    return this.mapToDetail(incident);
  }

  async getIncidents(
    applicationId?: string,
    status?: IncidentStatus,
    severity?: IncidentSeverity,
    page: number = 1,
    limit: number = 20,
  ): Promise<{ incidents: IncidentSummary[]; total: number }> {
    const where: any = {};

    if (applicationId) {
      where.applicationId = applicationId;
    }

    if (status) {
      where.status = status;
    }

    if (severity) {
      where.severity = severity;
    }

    const [incidents, total] = await this.prisma.$transaction([
      this.prisma.incident.findMany({
        where,
        include: {
          application: true,
          instance: true,
        },
        orderBy: { lastSeenAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.incident.count({ where }),
    ]);

    return {
      incidents: incidents.map((i) => this.mapToSummary(i)),
      total,
    };
  }

  async updateIncident(
    id: string,
    input: IncidentUpdateInput,
    actor?: string,
  ): Promise<IncidentSummary> {
    const existing = await this.prisma.incident.findUnique({
      where: { id },
    });

    if (!existing) {
      throw new NotFoundException(`Incident ${id} not found`);
    }

    if (input.status && input.status !== existing.status) {
      this.validateStatusTransition(
        existing.status as IncidentStatus,
        input.status,
      );
    }

    const updateData: any = {};

    if (input.title !== undefined) updateData.title = input.title;
    if (input.description !== undefined) updateData.description = input.description;
    if (input.severity !== undefined) {
      updateData.severity = input.severity;
      if (input.severity !== existing.severity) {
        updateData.metadata = {
          ...(existing.metadata as Record<string, unknown>),
          severityChangedAt: new Date().toISOString(),
          previousSeverity: existing.severity,
        } as Prisma.InputJsonValue;
      }
    }
    if (input.status !== undefined) {
      updateData.status = input.status;
      if (input.status === 'resolved') {
        updateData.resolvedAt = new Date();
      } else if (input.status === 'closed') {
        updateData.closedAt = new Date();
      }
    }
    if (input.assignedTo !== undefined) updateData.assignedTo = input.assignedTo;
    if (input.resolutionNotes !== undefined) updateData.resolutionNotes = input.resolutionNotes;
    if (input.metadata !== undefined) updateData.metadata = input.metadata as Prisma.InputJsonValue;

    const incident = await this.prisma.incident.update({
      where: { id },
      data: updateData,
      include: {
        application: true,
        instance: true,
      },
    });

    if (input.status && input.status !== existing.status) {
      await this.addTimelineEvent({
        incidentId: id,
        eventType: 'status_changed',
        title: `Status changed to ${input.status}`,
        description: `Incident status changed from ${existing.status} to ${input.status}`,
        actor,
        metadata: { previousStatus: existing.status, newStatus: input.status },
      });
    }

    if (input.severity && input.severity !== existing.severity) {
      await this.addTimelineEvent({
        incidentId: id,
        eventType: 'severity_changed',
        title: `Severity changed to ${input.severity}`,
        description: `Incident severity changed from ${existing.severity} to ${input.severity}`,
        actor,
        metadata: { previousSeverity: existing.severity, newSeverity: input.severity },
      });
    }

    if (input.assignedTo && input.assignedTo !== existing.assignedTo) {
      await this.addTimelineEvent({
        incidentId: id,
        eventType: 'assigned',
        title: 'Incident assigned',
        description: `Incident assigned to ${input.assignedTo}`,
        actor,
        metadata: { assignedTo: input.assignedTo, previousAssignedTo: existing.assignedTo },
      });
    }

    return this.mapToSummary(incident);
  }

  async addTimelineEvent(
    input: IncidentTimelineInput,
  ): Promise<IncidentTimelineEntry> {
    const event = await this.prisma.incidentTimeline.create({
      data: {
        incidentId: input.incidentId,
        eventType: input.eventType,
        title: input.title,
        description: input.description,
        actor: input.actor,
        metadata: (input.metadata ?? {}) as Prisma.InputJsonValue,
      },
    });

    return {
      id: event.id,
      eventType: event.eventType as any,
      title: event.title,
      description: (event.description ?? undefined) as string | undefined,
      actor: (event.actor ?? undefined) as string | undefined,
      timestamp: event.timestamp,
      metadata: event.metadata as Record<string, unknown>,
    };
  }

  async addNote(
    incidentId: string,
    note: string,
    actor?: string,
  ): Promise<IncidentTimelineEntry> {
    return this.addTimelineEvent({
      incidentId,
      eventType: 'note_added',
      title: 'Note added',
      description: note,
      actor,
      metadata: { type: 'note' },
    });
  }

  async resolveIncident(
    id: string,
    resolutionNotes: string,
    actor?: string,
  ): Promise<IncidentSummary> {
    return this.updateIncident(
      id,
      {
        status: 'resolved',
        resolutionNotes,
      },
      actor,
    );
  }

  async closeIncident(id: string, actor?: string): Promise<IncidentSummary> {
    return this.updateIncident(id, { status: 'closed' }, actor);
  }

  async reopenIncident(id: string, actor?: string): Promise<IncidentSummary> {
    return this.updateIncident(
      id,
      {
        status: 'open',
        resolvedAt: null,
        closedAt: null,
      },
      actor,
    );
  }

  async assignIncident(
    id: string,
    assignedTo: string,
    actor?: string,
  ): Promise<IncidentSummary> {
    return this.updateIncident(id, { assignedTo }, actor);
  }

  async getFingerprints(
    applicationId: string,
    isActive?: boolean,
  ): Promise<Array<{
    id: string;
    fingerprint: string;
    title: string;
    message: string;
    count: number;
    firstSeen: Date;
    lastSeen: Date;
    isActive: boolean;
    incidentId?: string;
  }>> {
    const where: any = { applicationId };
    if (isActive !== undefined) {
      where.isActive = isActive;
    }

    return this.prisma.incidentFingerprint.findMany({
      where,
      orderBy: { lastSeen: 'desc' },
    }) as Promise<Array<{
      id: string;
      fingerprint: string;
      title: string;
      message: string;
      count: number;
      firstSeen: Date;
      lastSeen: Date;
      isActive: boolean;
      incidentId?: string | undefined;
    }>>;
  }

  generateFingerprint(input: {
    errorName?: string;
    errorMessage?: string;
    errorStack?: string;
    method?: string;
    url?: string;
    statusCode?: number;
    eventType?: string;
  }): string {
    return this.fingerprinter.generate(input);
  }

  private validateStatusTransition(
    from: IncidentStatus,
    to: IncidentStatus,
  ): void {
    const transitions: Record<IncidentStatus, IncidentStatus[]> = {
      open: ['investigating', 'awaiting_approval', 'resolved', 'closed'],
      investigating: ['awaiting_approval', 'recovering', 'resolved', 'closed', 'open'],
      awaiting_approval: ['recovering', 'investigating', 'closed'],
      recovering: ['resolved', 'investigating', 'closed'],
      resolved: ['closed', 'open'],
      closed: ['open'],
    };

    const allowed = transitions[from];
    if (!allowed || !allowed.includes(to)) {
      throw new BadRequestException(
        `Invalid status transition from ${from} to ${to}`,
      );
    }
  }

  private mapToSummary(incident: any): IncidentSummary {
    return {
      id: incident.id,
      applicationId: incident.applicationId,
      instanceId: incident.instanceId,
      title: incident.title,
      description: incident.description,
      severity: incident.severity as IncidentSeverity,
      status: incident.status as IncidentStatus,
      source: incident.source as any,
      firstSeenAt: incident.firstSeenAt,
      lastSeenAt: incident.lastSeenAt,
      occurrenceCount: incident.occurrenceCount,
      assignedTo: incident.assignedTo,
      traceId: incident.traceId,
      fingerprint: incident.fingerprint,
      updatedAt: incident.updatedAt,
    };
  }

  private mapToDetail(incident: any): IncidentDetail {
    return {
      ...this.mapToSummary(incident),
      resolutionNotes: incident.resolutionNotes,
      timeline: incident.timeline.map((t: any) => ({
        id: t.id,
        eventType: t.eventType,
        title: t.title,
        description: t.description,
        actor: t.actor,
        timestamp: t.timestamp,
        metadata: t.metadata as Record<string, unknown>,
      })),
      errorGroups: incident.errorGroups.map((eg: any) => ({
        id: eg.id,
        fingerprint: eg.fingerprint,
        title: eg.title,
        message: eg.message,
        count: eg.count,
        firstSeen: eg.firstSeen,
        lastSeen: eg.lastSeen,
      })),
      relatedTraces: incident.events.map((e: any) => ({
        traceId: e.traceId!,
        spanId: e.spanId,
        eventType: e.eventType,
        title: e.title,
        timestamp: e.timestamp,
      })),
      recurrenceInfo: incident.recurrences?.[0]
        ? {
            recurrenceCount: incident.recurrences[0].recurrenceCount,
            previousIncidentId: incident.recurrences[0].previousIncidentId,
            previousIncidentTitle:
              incident.recurrences[0].previousIncident.title,
            detectedAt: incident.recurrences[0].detectedAt,
          }
        : undefined,
    };
  }
}
