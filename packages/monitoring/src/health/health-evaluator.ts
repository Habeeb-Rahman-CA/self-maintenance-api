import {
  HealthStatus,
  MonitoringCategory,
  RuleEvaluationResult,
} from '../types/monitoring-rules';
import {
  HealthEvaluationResult,
} from '../types/evaluation';
import { MonitoringRulesEngine } from '../rules/monitoring-rules-engine';

const CATEGORY_WEIGHTS: Record<MonitoringCategory, number> = {
  api: 0.35,
  runtime: 0.25,
  database: 0.2,
  cache: 0.1,
  queue: 0.05,
  infrastructure: 0.05,
};

const STATUS_SCORES: Record<HealthStatus, number> = {
  healthy: 0,
  degraded: 1,
  unhealthy: 2,
  unknown: 3,
};

export class HealthEvaluator {
  constructor(private readonly rulesEngine: MonitoringRulesEngine) {}

  evaluateApplicationHealth(
    applicationId: string,
    instanceId: string | undefined,
    ruleResults: RuleEvaluationResult[],
  ): HealthEvaluationResult {
    const categoryStatuses: Record<MonitoringCategory, HealthStatus> = {
      api: 'healthy',
      runtime: 'healthy',
      database: 'healthy',
      cache: 'healthy',
      queue: 'healthy',
      infrastructure: 'healthy',
    };

    // Determine status per category based on worst rule result
    for (const result of ruleResults) {
      if (!result.breached) continue;

      const current = categoryStatuses[result.category as MonitoringCategory];
      const newScore = STATUS_SCORES[result.status as HealthStatus];
      const currentScore = STATUS_SCORES[current as HealthStatus];

      if (newScore > currentScore) {
        categoryStatuses[result.category as MonitoringCategory] = result.status;
      }
    }

    // Determine overall status - worst category wins
    let overallStatus: HealthStatus = 'healthy';
    let maxScore = 0;

    for (const [category, status] of Object.entries(categoryStatuses)) {
      const cat = category as MonitoringCategory;
      const score = STATUS_SCORES[status] * (CATEGORY_WEIGHTS[cat] || 0.1);
      if (score > maxScore) {
        maxScore = score;
        overallStatus = status;
      }
    }

    // Also consider overall breached rules
    const hasCriticalBreach = ruleResults.some((r) => r.status === 'unhealthy');
    const hasDegradedBreach = ruleResults.some((r) => r.status === 'degraded');

    if (hasCriticalBreach && overallStatus !== 'unhealthy') {
      overallStatus = 'unhealthy';
    } else if (hasDegradedBreach && overallStatus === 'healthy') {
      overallStatus = 'degraded';
    }

    if (ruleResults.length === 0) {
      overallStatus = 'unknown';
    }

    return {
      applicationId,
      instanceId,
      overallStatus,
      categoryStatuses,
      ruleResults,
      evaluatedAt: new Date(),
      evaluationWindowSeconds: 300,
    };
  }

  combineEvaluations(
    evaluations: HealthEvaluationResult[],
  ): HealthEvaluationResult {
    if (evaluations.length === 0) {
      return {
        applicationId: '',
        overallStatus: 'unknown',
        categoryStatuses: {
          api: 'unknown',
          runtime: 'unknown',
          database: 'unknown',
          cache: 'unknown',
          queue: 'unknown',
          infrastructure: 'unknown',
        },
        ruleResults: [],
        evaluatedAt: new Date(),
        evaluationWindowSeconds: 300,
      };
    }

    // Use the first evaluation as base, combine rule results
    const base = evaluations[0];
    const allRuleResults = evaluations.flatMap((e) => e.ruleResults);

    // Determine worst overall status
    const statusScores = evaluations.map((e) => STATUS_SCORES[e.overallStatus]);
    const worstScore = Math.max(...statusScores);
    const overallStatus = Object.entries(STATUS_SCORES).find(
      ([, score]) => score === worstScore,
    )?.[0] as HealthStatus || 'unknown';

    // Combine category statuses - worst wins
    const categoryStatuses: Record<MonitoringCategory, HealthStatus> = {
      api: 'healthy',
      runtime: 'healthy',
      database: 'healthy',
      cache: 'healthy',
      queue: 'healthy',
      infrastructure: 'healthy',
    };

    for (const evalResult of evaluations) {
      for (const [category, status] of Object.entries(
        evalResult.categoryStatuses,
      )) {
        const cat = category as MonitoringCategory;
        const current = categoryStatuses[cat];
        const newScore = STATUS_SCORES[status as HealthStatus];
        const currentScore = STATUS_SCORES[current];

        if (newScore > currentScore) {
          categoryStatuses[cat] = status as HealthStatus;
        }
      }
    }

    return {
      applicationId: base.applicationId,
      instanceId: base.instanceId,
      overallStatus,
      categoryStatuses,
      ruleResults: allRuleResults,
      evaluatedAt: new Date(),
      evaluationWindowSeconds: base.evaluationWindowSeconds,
    };
  }

  statusToScore(status: HealthStatus): number {
    return STATUS_SCORES[status];
  }

  isHealthy(status: HealthStatus): boolean {
    return status === 'healthy';
  }

  isDegraded(status: HealthStatus): boolean {
    return status === 'degraded';
  }

  isUnhealthy(status: HealthStatus): boolean {
    return status === 'unhealthy';
  }

  isUnknown(status: HealthStatus): boolean {
    return status === 'unknown';
  }
}
