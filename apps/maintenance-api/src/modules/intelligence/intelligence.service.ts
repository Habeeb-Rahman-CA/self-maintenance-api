import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import {
  AIDiagnosticWorker,
  AIConfig,
  AIContextManager,
  AIResponseValidator,
  AIDiagnosticResponse,
} from '@bilet/intelligence-engine';

@Injectable()
export class IntelligenceService {
  private readonly logger = new Logger(IntelligenceService.name);
  private worker: AIDiagnosticWorker;
  private contextManager: AIContextManager;
  private validator: AIResponseValidator;
  private config: AIConfig;

  constructor(private readonly prisma: PrismaService) {
    this.config = {
      provider: ((process.env.AI_PROVIDER as AIConfig['provider']) ?? 'ollama') as AIConfig['provider'],
      model: process.env.AI_MODEL ?? 'llama3.1:8b',
      endpoint: process.env.AI_ENDPOINT ?? 'http://localhost:11434',
      apiKey: process.env.AI_API_KEY,
      maxTokens: parseInt(process.env.AI_MAX_TOKENS ?? '2000', 10),
      temperature: parseFloat(process.env.AI_TEMPERATURE ?? '0.3'),
      enableCache: (process.env.AI_ENABLE_CACHE ?? 'true') === 'true',
      cacheTtlSeconds: parseInt(process.env.AI_CACHE_TTL ?? '3600', 10),
      maxContextSize: parseInt(process.env.AI_MAX_CONTEXT_SIZE ?? '8000', 10),
      requireHumanReview: (process.env.AI_REQUIRE_HUMAN_REVIEW ?? 'true') === 'true',
      allowedActions: [
        'restart_service',
        'clear_cache',
        'scale_resources',
        'rollback_deployment',
      ],
      blockedPatterns: [
        /password/i,
        /secret/i,
        /token/i,
        /api_key/i,
        /credential/i,
      ],
    };

    this.worker = new AIDiagnosticWorker(this.config);
    this.contextManager = new AIContextManager(this.config);
    this.validator = new AIResponseValidator(this.config);
  }

  async diagnoseIncident(
    incidentId: string,
  ): Promise<{
    success: boolean;
    diagnosis?: {
      id: string;
      summary: string;
      confidence: number;
      requiresHumanReview: boolean;
      causes: Array<{ cause: string; confidence: number; evidence: string[] }>;
      recommendations: Array<{ title: string; description: string; risk: string }>;
    };
    usage?: {
      promptTokens: number;
      completionTokens: number;
      totalTokens: number;
      estimatedCost: number;
    };
    error?: string;
  }> {
    // Fetch incident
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

    // Fetch recent metrics
    const recentMetrics = await this.prisma.metricSnapshot.findMany({
      where: {
        applicationId: incident.applicationId,
        ...(incident.instanceId ? { instanceId: incident.instanceId } : {}),
        recordedAt: {
          gte: new Date(Date.now() - 60 * 60 * 1000), // last hour
        },
      },
      orderBy: { recordedAt: 'desc' },
      take: 50,
    });

    // Fetch related incidents (same fingerprint, different incident)
    const relatedIncidents = await this.prisma.incident.findMany({
      where: {
        fingerprint: incident.fingerprint,
        id: { not: incidentId },
      },
      orderBy: { firstSeenAt: 'desc' },
      take: 5,
    });

    // Build AI context
    const context = this.contextManager.buildContext(
      {
        id: incident.id,
        applicationId: incident.applicationId,
        instanceId: incident.instanceId ?? undefined,
        title: incident.title,
        description: incident.description ?? undefined,
        severity: incident.severity,
        status: incident.status,
        traceId: incident.traceId ?? undefined,
        fingerprint: incident.fingerprint ?? undefined,
        firstSeenAt: incident.firstSeenAt,
        lastSeenAt: incident.lastSeenAt,
        occurrenceCount: incident.occurrenceCount,
      },
      incident.events.map((e) => ({
        eventType: e.eventType,
        title: e.title,
        timestamp: e.timestamp,
        data: e.metadata as Record<string, unknown>,
      })),
      recentMetrics.map((m) => ({
        metricName: m.metricName,
        value: m.value,
        timestamp: m.recordedAt,
        tags: m.tags as Record<string, string>,
      })),
      undefined, // traces - would come from Tempo integration
      relatedIncidents.map((i) => ({
        incidentId: i.id,
        title: i.title,
        status: i.status,
        severity: i.severity,
        similarity: 0.8, // same fingerprint
      })),
      undefined, // deployments
      undefined, // infrastructure
    );

    // Check cache
    if (this.config.enableCache) {
      const cacheKey = this.contextManager.generateCacheKey(context);
      const cached = await this.prisma.aICache.findFirst({
        where: { cacheKey, applicationId: incident.applicationId },
        orderBy: { createdAt: 'desc' },
      });

      if (cached && cached.expiresAt && cached.expiresAt > new Date()) {
        this.logger.log(`Cache hit for incident ${incidentId}`);
        const cachedResponse = cached.response as unknown as AIDiagnosticResponse;
        return {
          success: true,
          diagnosis: {
            id: cached.diagnosisId ?? '',
            summary: cachedResponse.summary,
            confidence:
              cachedResponse.probableCauses[0]?.confidence ?? 0,
            requiresHumanReview: cachedResponse.requiresHumanReview,
            causes: cachedResponse.probableCauses.map((c) => ({
              cause: c.cause,
              confidence: c.confidence,
              evidence: c.evidence,
            })),
            recommendations: cachedResponse.recommendations.map((r) => ({
              title: r.title,
              description: r.description,
              risk: r.risk,
            })),
          },
        };
      }
    }

    // Run AI diagnosis
    const result = await this.worker.diagnose(context);

    if (!result.success || !result.response) {
      // Record failed usage
      await this.recordUsage(
        incident.applicationId,
        incidentId,
        'ollama',
        0,
        0,
        0,
        0,
        'error',
        result.error,
      );
      return { success: false, error: result.error };
    }

    // Save diagnosis to database
    const diagnosis = await this.prisma.aIDiagnosis.create({
      data: {
        incidentId: incident.id,
        applicationId: incident.applicationId,
        summary: result.response.summary,
        model: this.config.model,
        provider: this.config.provider,
        status: 'completed',
        summaryText: result.response.summary,
        confidence:
          result.response.probableCauses[0]?.confidence ?? 0,
        requiresHumanReview: result.response.requiresHumanReview,
        rawResponse: result.response as unknown as Prisma.InputJsonValue,
        validatedResponse: result.response as unknown as Prisma.InputJsonValue,
        completedAt: new Date(),
      },
      include: {
        causes: true,
        recommendations: true,
      },
    });

    // Save causes
    if (result.response.probableCauses.length > 0) {
      await this.prisma.aIDiagnosisCause.createMany({
        data: result.response.probableCauses.map((c) => ({
          diagnosisId: diagnosis.id,
          cause: c.cause,
          confidence: c.confidence,
          evidence: c.evidence as Prisma.InputJsonValue,
        })),
      });
    }

    // Save recommendations
    if (result.response.recommendations.length > 0) {
      await this.prisma.aIDiagnosisRecommendation.createMany({
        data: result.response.recommendations.map((r) => ({
          diagnosisId: diagnosis.id,
          title: r.title,
          description: r.description,
          risk: r.risk,
        })),
      });
    }

    // Cache the result
    if (this.config.enableCache) {
      const cacheKey = this.contextManager.generateCacheKey(context);
      const existingCache = await this.prisma.aICache.findFirst({
        where: { cacheKey, applicationId: incident.applicationId },
      });

      if (existingCache) {
        await this.prisma.aICache.update({
          where: { id: existingCache.id },
          data: {
            diagnosisId: diagnosis.id,
            response: result.response as unknown as Prisma.InputJsonValue,
            expiresAt: new Date(Date.now() + this.config.cacheTtlSeconds * 1000),
          },
        });
      } else {
        await this.prisma.aICache.create({
          data: {
            cacheKey,
            applicationId: incident.applicationId,
            diagnosisId: diagnosis.id,
            response: result.response as unknown as Prisma.InputJsonValue,
            expiresAt: new Date(Date.now() + this.config.cacheTtlSeconds * 1000),
          },
        });
      }
    }

    // Record usage
    if (result.usage) {
      await this.recordUsage(
        incident.applicationId,
        incidentId,
        this.config.provider,
        result.usage.promptTokens,
        result.usage.completionTokens,
        result.usage.totalTokens,
        result.usage.estimatedCost,
        'success',
      );
    }

    return {
      success: true,
      diagnosis: {
        id: diagnosis.id,
        summary: result.response.summary,
        confidence:
          result.response.probableCauses[0]?.confidence ?? 0,
        requiresHumanReview: result.response.requiresHumanReview,
        causes: result.response.probableCauses.map((c) => ({
          cause: c.cause,
          confidence: c.confidence,
          evidence: c.evidence,
        })),
        recommendations: result.response.recommendations.map((r) => ({
          title: r.title,
          description: r.description,
          risk: r.risk,
        })),
      },
      usage: result.usage,
    };
  }

  async getDiagnosis(
    incidentId: string,
  ): Promise<Array<{
    id: string;
    summary: string;
    confidence: number;
    requiresHumanReview: boolean;
    model: string;
    provider: string;
    status: string;
    createdAt: Date;
    completedAt?: Date;
    causes: Array<{ cause: string; confidence: number; evidence: string[] }>;
    recommendations: Array<{ title: string; description: string; risk: string }>;
  }>> {
    const diagnoses = await this.prisma.aIDiagnosis.findMany({
      where: { incidentId },
      include: {
        causes: true,
        recommendations: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return diagnoses.map((d) => ({
      id: d.id,
      summary: d.summaryText,
      confidence: d.confidence,
      requiresHumanReview: d.requiresHumanReview,
      model: d.model,
      provider: d.provider,
      status: d.status,
      createdAt: d.createdAt,
      completedAt: d.completedAt ?? undefined,
      causes: d.causes.map((c) => ({
        cause: c.cause,
        confidence: c.confidence,
        evidence: c.evidence as string[],
      })),
      recommendations: d.recommendations.map((r) => ({
        title: r.title,
        description: r.description,
        risk: r.risk,
      })),
    }));
  }

  async getUsageStats(
    applicationId: string,
    days: number = 30,
  ): Promise<{
    totalRequests: number;
    totalTokens: number;
    estimatedCost: number;
    byProvider: Array<{ provider: string; count: number; cost: number }>;
    byStatus: Array<{ status: string; count: number }>;
  }> {
    const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const usage = await this.prisma.aIUsage.findMany({
      where: {
        applicationId,
        createdAt: { gte: startDate },
      },
    });

    const totalRequests = usage.length;
    const totalTokens = usage.reduce((sum, u) => sum + u.totalTokens, 0);
    const estimatedCost = usage.reduce((sum, u) => sum + u.estimatedCost, 0);

    const byProvider = usage.reduce(
      (acc, u) => {
        const existing = acc.find((a) => a.provider === u.provider);
        if (existing) {
          existing.count += 1;
          existing.cost += u.estimatedCost;
        } else {
          acc.push({ provider: u.provider, count: 1, cost: u.estimatedCost });
        }
        return acc;
      },
      [] as Array<{ provider: string; count: number; cost: number }>,
    );

    const byStatus = usage.reduce(
      (acc, u) => {
        const existing = acc.find((a) => a.status === u.status);
        if (existing) {
          existing.count += 1;
        } else {
          acc.push({ status: u.status, count: 1 });
        }
        return acc;
      },
      [] as Array<{ status: string; count: number }>,
    );

    return { totalRequests, totalTokens, estimatedCost, byProvider, byStatus };
  }

  async clearCache(applicationId: string): Promise<{ deleted: number }> {
    const result = await this.prisma.aICache.deleteMany({
      where: { applicationId },
    });
    return { deleted: result.count };
  }

  private async recordUsage(
    applicationId: string,
    incidentId: string | undefined,
    provider: string,
    promptTokens: number,
    completionTokens: number,
    totalTokens: number,
    estimatedCost: number,
    status: string,
    error?: string,
  ): Promise<void> {
    await this.prisma.aIUsage.create({
      data: {
        applicationId,
        incidentId,
        provider,
        model: this.config.model,
        promptTokens,
        completionTokens,
        totalTokens,
        estimatedCost,
        status,
        ...(error ? { metadata: { error } as Prisma.InputJsonValue } : {}),
      },
    });
  }
}
