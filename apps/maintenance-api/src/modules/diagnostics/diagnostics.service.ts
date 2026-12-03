import {
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import {
  DiagnosticOrchestrator,
  DiagnosticProvider,
  IncidentContext,
  DiagnosticOrchestrationResult,
  DiagnosticResult,
  DiagnosticEvidenceItem,
  DiagnosticRecommendation,
} from '@bilet/diagnostic-engine';
import {
  HttpErrorDiagnosticProvider,
} from '@bilet/diagnostic-engine';
import {
  DatabaseFailureDiagnosticProvider,
} from '@bilet/diagnostic-engine';
import {
  PerformanceDegradationDiagnosticProvider,
} from '@bilet/diagnostic-engine';
import {
  QueueFailureDiagnosticProvider,
} from '@bilet/diagnostic-engine';
import {
  InfrastructureFailureDiagnosticProvider,
} from '@bilet/diagnostic-engine';
import {
  ExternalApiFailureDiagnosticProvider,
} from '@bilet/diagnostic-engine';

@Injectable()
export class DiagnosticsService {
  private readonly logger = new Logger(DiagnosticsService.name);
  private orchestrator: DiagnosticOrchestrator;

  constructor(private readonly prisma: PrismaService) {
    this.orchestrator = new DiagnosticOrchestrator();

    // Register all diagnostic providers
    this.orchestrator.registerProvider(new HttpErrorDiagnosticProvider());
    this.orchestrator.registerProvider(new DatabaseFailureDiagnosticProvider());
    this.orchestrator.registerProvider(
      new PerformanceDegradationDiagnosticProvider(),
    );
    this.orchestrator.registerProvider(new QueueFailureDiagnosticProvider());
    this.orchestrator.registerProvider(
      new InfrastructureFailureDiagnosticProvider(),
    );
    this.orchestrator.registerProvider(
      new ExternalApiFailureDiagnosticProvider(),
    );
  }

  async investigateIncident(
    incidentId: string,
  ): Promise<DiagnosticOrchestrationResult> {
    // Fetch incident details
    const incident = await this.prisma.incident.findUnique({
      where: { id: incidentId },
      include: {
        application: true,
        instance: true,
        events: {
          orderBy: { timestamp: 'desc' },
          take: 50,
        },
      },
    });

    if (!incident) {
      throw new NotFoundException(`Incident ${incidentId} not found`);
    }

    // Fetch recent metrics for the application
    const recentMetrics = await this.prisma.metricSnapshot.findMany({
      where: {
        applicationId: incident.applicationId,
        ...(incident.instanceId ? { instanceId: incident.instanceId } : {}),
        recordedAt: {
          gte: new Date(Date.now() - 60 * 60 * 1000), // last hour
        },
      },
      orderBy: { recordedAt: 'desc' },
      take: 100,
    });

    // Build incident context
    const context: IncidentContext = {
      incidentId: incident.id,
      applicationId: incident.applicationId,
      instanceId: incident.instanceId ?? undefined,
      title: incident.title,
      description: incident.description ?? undefined,
      severity: incident.severity as any,
      status: incident.status as any,
      traceId: incident.traceId ?? undefined,
      fingerprint: incident.fingerprint ?? undefined,
      firstSeenAt: incident.firstSeenAt,
      lastSeenAt: incident.lastSeenAt,
      occurrenceCount: incident.occurrenceCount,
      recentEvents: incident.events.map((e) => ({
        eventType: e.eventType,
        title: e.title,
        timestamp: e.timestamp,
        data: e.metadata as Record<string, unknown>,
      })),
      recentMetrics: recentMetrics.map((m) => ({
        metricName: m.metricName,
        value: m.value,
        timestamp: m.recordedAt,
        tags: m.tags as Record<string, string>,
      })),
    };

    // Run diagnostic investigation
    const result = await this.orchestrator.investigate(context);

    // Save diagnostic result to database
    await this.saveDiagnostic(incident, result);

    return result;
  }

  async getDiagnosticsForIncident(
    incidentId: string,
  ): Promise<Array<{
    id: string;
    rootCause: string;
    confidence: string;
    status: string;
    provider: string;
    createdAt: Date;
    completedAt?: Date;
  }>> {
    const diagnostics = await this.prisma.diagnostic.findMany({
      where: { incidentId },
      orderBy: { createdAt: 'desc' },
    });

    return diagnostics.map((d) => ({
      id: d.id,
      rootCause: d.rootCause,
      confidence: d.confidence,
      status: d.status,
      provider: d.provider,
      createdAt: d.createdAt,
      completedAt: d.completedAt ?? undefined,
    }));
  }

  async getDiagnosticEvidence(
    diagnosticId: string,
  ): Promise<Array<{
    id: string;
    source: string;
    title: string;
    description?: string;
    severity: string;
    data: Record<string, unknown>;
    timestamp: Date;
  }>> {
    const evidence = await this.prisma.diagnosticEvidence.findMany({
      where: { diagnosticId },
      orderBy: { timestamp: 'desc' },
    });

    return evidence.map((e) => ({
      id: e.id,
      source: e.source,
      title: e.title,
      description: e.description ?? undefined,
      severity: e.severity,
      data: e.data as Record<string, unknown>,
      timestamp: e.timestamp,
    }));
  }

  private async saveDiagnostic(
    incident: any,
    result: DiagnosticOrchestrationResult,
  ): Promise<void> {
    const diagnostic = await this.prisma.diagnostic.create({
      data: {
        incidentId: incident.id,
        applicationId: incident.applicationId,
        rootCause: result.overallRootCause,
        confidence: result.overallConfidence,
        status: 'completed',
        provider: 'orchestrator',
        evidence: {
          providerResults: result.providerResults.map((r) => ({
            category: r.category,
            rootCause: r.rootCause,
            confidence: r.confidence,
          })),
          allEvidence: result.allEvidence,
        } as unknown as Prisma.InputJsonValue,
        recommendations: result.allRecommendations as unknown as Prisma.InputJsonValue,
        completedAt: new Date(),
      },
    });

    // Save evidence items
    if (result.allEvidence.length > 0) {
      await this.prisma.diagnosticEvidence.createMany({
        data: result.allEvidence.map((e) => ({
          diagnosticId: diagnostic.id,
          source: e.source,
          title: e.title,
          description: e.description,
          severity: e.severity,
          data: e.data as Prisma.InputJsonValue,
          timestamp: new Date(),
        })),
      });
    }
  }

  getRegisteredProviders(): string[] {
    return this.orchestrator.getRegisteredProviders();
  }
}
