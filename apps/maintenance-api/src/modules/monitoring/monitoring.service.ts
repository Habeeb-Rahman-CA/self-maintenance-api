import {
  Injectable,
  Logger,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  MonitoringRule,
  MetricDataPoint,
  HealthStatus,
  DEFAULT_MONITORING_RULES as DefaultRules,
} from '@bilet/monitoring';
import { MonitoringRulesEngine } from '@bilet/monitoring';
import { HealthEvaluator } from '@bilet/monitoring';

const DEFAULT_MONITORING_RULES = DefaultRules;

@Injectable()
export class MonitoringService {
  private readonly logger = new Logger(MonitoringService.name);
  private rulesEngine: MonitoringRulesEngine;
  private healthEvaluator: HealthEvaluator;

  constructor(private readonly prisma: PrismaService) {
    this.rulesEngine = new MonitoringRulesEngine(
      Object.values(DEFAULT_MONITORING_RULES),
    );
    this.healthEvaluator = new HealthEvaluator(this.rulesEngine);
  }

  async recordMetrics(
    applicationId: string,
    instanceId: string | undefined,
    dataPoints: MetricDataPoint[],
  ): Promise<void> {
    if (!dataPoints || dataPoints.length === 0) {
      return;
    }

    // Store metric snapshots
    for (const dp of dataPoints) {
      await this.prisma.metricSnapshot.create({
        data: {
          applicationId,
          instanceId,
          metricName: dp.metricName,
          value: dp.value,
          tags: dp.tags ?? {},
          recordedAt: dp.timestamp,
        },
      });
    }

    this.logger.debug(
      `Recorded ${dataPoints.length} metric data points for application ${applicationId}`,
    );
  }

  async evaluateHealth(
    applicationId: string,
    instanceId?: string,
    windowSeconds: number = 300,
  ): Promise<{
    applicationId: string;
    instanceId?: string;
    overallStatus: HealthStatus;
    categoryStatuses: Record<string, HealthStatus>;
    ruleResults: any[];
    evaluatedAt: Date;
  }> {
    const windowEnd = new Date();
    const windowStart = new Date(windowEnd.getTime() - windowSeconds * 1000);

    // Fetch metric data points from the evaluation window
    const dataPoints = await this.prisma.metricSnapshot.findMany({
      where: {
        applicationId,
        ...(instanceId ? { instanceId } : {}),
        recordedAt: {
          gte: windowStart,
          lte: windowEnd,
        },
      },
      orderBy: { recordedAt: 'asc' },
    });

    if (dataPoints.length === 0) {
      return {
        applicationId,
        instanceId,
        overallStatus: 'unknown' as HealthStatus,
        categoryStatuses: {
          api: 'unknown' as HealthStatus,
          runtime: 'unknown' as HealthStatus,
          database: 'unknown' as HealthStatus,
          cache: 'unknown' as HealthStatus,
          queue: 'unknown' as HealthStatus,
          infrastructure: 'unknown' as HealthStatus,
        },
        ruleResults: [],
        evaluatedAt: windowEnd,
      };
    }

    // Convert Prisma records to MetricDataPoint format
    const metricDataPoints: MetricDataPoint[] = dataPoints.map((dp) => ({
      metricName: dp.metricName,
      value: dp.value,
      timestamp: dp.recordedAt,
      tags: dp.tags as Record<string, string>,
    }));

    // Aggregate metrics within the window
    const aggregated = this.rulesEngine.aggregateMetrics(
      metricDataPoints,
      windowStart,
      windowEnd,
    );

    // Evaluate each rule against aggregated metrics
    const ruleResults: any[] = [];
    const rules = this.rulesEngine.getAllRules();

    for (const rule of rules) {
      if (!rule.enabled) continue;

      const matchingAggregated = aggregated.find(
        (a) => a.metricName === rule.metricName,
      );

      if (!matchingAggregated) {
        // No data for this metric - mark as unknown
        ruleResults.push({
          ruleId: rule.id,
          ruleName: rule.name,
          category: rule.category,
          metricName: rule.metricName,
          currentValue: 0,
          threshold: rule.threshold,
          comparison: rule.comparison,
          breached: false,
          status: 'unknown' as HealthStatus,
          evaluationWindowSeconds: rule.evaluationWindowSeconds,
          sampleCount: 0,
          timestamp: windowEnd,
          hysteresisApplied: false,
        });
        continue;
      }

      const result = this.rulesEngine.evaluateRule(rule, matchingAggregated);
      ruleResults.push(result);
    }

    // Evaluate overall health
    const healthResult = this.healthEvaluator.evaluateApplicationHealth(
      applicationId,
      instanceId,
      ruleResults,
    );

    // Store health status
    await this.prisma.healthStatus.create({
      data: {
        applicationId,
        instanceId,
        overallStatus: healthResult.overallStatus,
        categoryStatuses: healthResult.categoryStatuses as any,
        evaluatedAt: healthResult.evaluatedAt,
      },
    });

    // Create incidents for unhealthy statuses
    for (const result of ruleResults) {
      if (result.status === 'unhealthy' && result.breached) {
        await this.createOrUpdateIncident(
          applicationId,
          instanceId,
          result,
        );
      }
    }

    return {
      applicationId: healthResult.applicationId,
      instanceId: healthResult.instanceId,
      overallStatus: healthResult.overallStatus,
      categoryStatuses: healthResult.categoryStatuses as Record<string, HealthStatus>,
      ruleResults,
      evaluatedAt: healthResult.evaluatedAt,
    };
  }

  async getHealthStatus(
    applicationId: string,
    instanceId?: string,
  ): Promise<{
    applicationId: string;
    instanceId?: string;
    overallStatus: HealthStatus;
    categoryStatuses: Record<string, HealthStatus>;
    evaluatedAt: Date;
    history: Array<{
      overallStatus: HealthStatus;
      evaluatedAt: Date;
    }>;
  }> {
    // Get latest health status
    const latest = await this.prisma.healthStatus.findFirst({
      where: {
        applicationId,
        ...(instanceId ? { instanceId } : {}),
      },
      orderBy: { evaluatedAt: 'desc' },
    });

    // Get health history (last 24 hours)
    const historyStart = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const history = await this.prisma.healthStatus.findMany({
      where: {
        applicationId,
        ...(instanceId ? { instanceId } : {}),
        evaluatedAt: {
          gte: historyStart,
        },
      },
      orderBy: { evaluatedAt: 'asc' },
      take: 100,
    });

    if (!latest) {
      return {
        applicationId,
        instanceId,
        overallStatus: 'unknown' as HealthStatus,
        categoryStatuses: {
          api: 'unknown' as HealthStatus,
          runtime: 'unknown' as HealthStatus,
          database: 'unknown' as HealthStatus,
          cache: 'unknown' as HealthStatus,
          queue: 'unknown' as HealthStatus,
          infrastructure: 'unknown' as HealthStatus,
        },
        evaluatedAt: new Date(),
        history: [],
      };
    }

    return {
      applicationId,
      instanceId,
      overallStatus: latest.overallStatus as HealthStatus,
      categoryStatuses: latest.categoryStatuses as Record<string, HealthStatus>,
      evaluatedAt: latest.evaluatedAt,
      history: history.map((h) => ({
        overallStatus: h.overallStatus as HealthStatus,
        evaluatedAt: h.evaluatedAt,
      })),
    };
  }

  async getMetricsHistory(
    applicationId: string,
    metricName: string,
    instanceId?: string,
    hours: number = 24,
  ): Promise<Array<{ value: number; timestamp: Date }>> {
    const startTime = new Date(Date.now() - hours * 60 * 60 * 1000);

    const snapshots = await this.prisma.metricSnapshot.findMany({
      where: {
        applicationId,
        metricName,
        ...(instanceId ? { instanceId } : {}),
        recordedAt: {
          gte: startTime,
        },
      },
      orderBy: { recordedAt: 'asc' },
      take: 1000,
    });

    return snapshots.map((s) => ({
      value: s.value,
      timestamp: s.recordedAt,
    }));
  }

  async getRules(): Promise<MonitoringRule[]> {
    return this.rulesEngine.getAllRules();
  }

  async updateRule(ruleId: string, updates: Partial<MonitoringRule>): Promise<MonitoringRule> {
    const rule = this.rulesEngine.getRule(ruleId);
    if (!rule) {
      throw new BadRequestException(`Rule ${ruleId} not found`);
    }

    const updatedRule: MonitoringRule = { ...rule, ...updates };
    this.rulesEngine.addRule(updatedRule);
    return updatedRule;
  }

  async getActiveAlerts(): Promise<any[]> {
    return this.rulesEngine.getActiveAlerts();
  }

  private async createOrUpdateIncident(
    applicationId: string,
    instanceId: string | undefined,
    result: any,
  ): Promise<void> {
    // Check if an open incident already exists for this rule
    const existing = await this.prisma.incident.findFirst({
      where: {
        applicationId,
        ...(instanceId ? { instanceId } : {}),
        status: 'open',
      },
    });

    // Filter in code since JSON contains filter is not reliable
    const matchingExisting = existing &&
      (existing.metadata as Record<string, unknown>)?.ruleId === result.ruleId;

    if (matchingExisting) {
      // Update existing incident
      const metadata = existing.metadata as Record<string, unknown>;
      await this.prisma.incident.update({
        where: { id: existing.id },
        data: {
          metadata: {
            ...metadata,
            lastBreachAt: new Date().toISOString(),
            currentValue: result.currentValue,
            breachCount: ((metadata?.breachCount as number) ?? 0) + 1,
          } as any,
        },
      });
      return;
    }

    // Create new incident
    await this.prisma.incident.create({
      data: {
        applicationId,
        instanceId,
        title: `Monitoring alert: ${result.ruleName}`,
        description: `${result.metricName} is ${result.currentValue} (threshold: ${result.threshold})`,
        severity: result.status === 'unhealthy' ? 'high' : 'medium',
        status: 'open',
        source: 'engine',
        firstSeenAt: new Date(),
        lastSeenAt: new Date(),
        metadata: {
          ruleId: result.ruleId,
          ruleName: result.ruleName,
          metricName: result.metricName,
          currentValue: result.currentValue,
          threshold: result.threshold,
          comparison: result.comparison,
          breachCount: 1,
        },
      },
    });
  }
}
