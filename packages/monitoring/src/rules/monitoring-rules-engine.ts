import {
  MonitoringRule,
  MetricDataPoint,
  AggregatedMetric,
  RuleEvaluationResult,
  HealthStatus,
  AlertState,
} from '../types/monitoring-rules';

const DEFAULT_HYSTERESIS_MULTIPLIER = 0.8;

export class MonitoringRulesEngine {
  private rules: Map<string, MonitoringRule> = new Map();
  private alertStates: Map<string, AlertState> = new Map();

  constructor(rules: MonitoringRule[]) {
    for (const rule of rules) {
      this.rules.set(rule.id, rule);
    }
  }

  addRule(rule: MonitoringRule): void {
    this.rules.set(rule.id, rule);
  }

  removeRule(ruleId: string): void {
    this.rules.delete(ruleId);
  }

  getRule(ruleId: string): MonitoringRule | undefined {
    return this.rules.get(ruleId);
  }

  getAllRules(): MonitoringRule[] {
    return Array.from(this.rules.values());
  }

  aggregateMetrics(
    dataPoints: MetricDataPoint[],
    windowStart: Date,
    windowEnd: Date,
  ): AggregatedMetric[] {
    const byMetric = new Map<string, MetricDataPoint[]>();

    for (const dp of dataPoints) {
      if (dp.timestamp < windowStart || dp.timestamp > windowEnd) {
        continue;
      }
      if (!byMetric.has(dp.metricName)) {
        byMetric.set(dp.metricName, []);
      }
      byMetric.get(dp.metricName)!.push(dp);
    }

    const results: AggregatedMetric[] = [];
    for (const [metricName, points] of byMetric) {
      if (points.length === 0) continue;

      const values = points.map((p) => p.value).sort((a, b) => a - b);
      const count = values.length;
      const sum = values.reduce((a, b) => a + b, 0);
      const avg = sum / count;
      const min = values[0];
      const max = values[count - 1];

      const p50 = values[Math.floor(count * 0.5)];
      const p95 = values[Math.floor(count * 0.95)];
      const p99 = values[Math.floor(count * 0.99)];

      results.push({
        metricName,
        count,
        sum,
        avg,
        min,
        max,
        p50,
        p95,
        p99,
        windowStart,
        windowEnd,
      });
    }

    return results;
  }

  evaluateRule(
    rule: MonitoringRule,
    aggregated: AggregatedMetric,
  ): RuleEvaluationResult {
    const hysteresisThreshold =
      rule.hysteresisMultiplier !== undefined
        ? rule.threshold * rule.hysteresisMultiplier
        : rule.threshold * DEFAULT_HYSTERESIS_MULTIPLIER;

    const alertKey = `${rule.id}:${aggregated.metricName}`;
    const existingAlert = this.alertStates.get(alertKey);

    let breached = false;
    let hysteresisApplied = false;

    const currentValue = this.getMetricValue(rule, aggregated);

    // Check if we're in an active alert state (hysteresis)
    if (existingAlert && existingAlert.isActive) {
      // Already alerting - use hysteresis threshold to avoid flapping
      breached = this.compare(currentValue, hysteresisThreshold, rule.comparison);
      hysteresisApplied = true;
    } else {
      // Not alerting - use normal threshold
      breached = this.compare(currentValue, rule.threshold, rule.comparison);
    }

    // Determine status
    let status: HealthStatus = 'healthy';
    if (breached) {
      status = 'unhealthy';
    }

    // Update alert state with deduplication
    this.updateAlertState(
      alertKey,
      rule,
      existingAlert,
      breached,
      currentValue,
    );

    return {
      ruleId: rule.id,
      ruleName: rule.name,
      category: rule.category,
      metricName: rule.metricName,
      currentValue,
      threshold: hysteresisApplied ? hysteresisThreshold : rule.threshold,
      comparison: rule.comparison,
      breached,
      status,
      evaluationWindowSeconds: rule.evaluationWindowSeconds,
      sampleCount: aggregated.count,
      timestamp: new Date(),
      hysteresisApplied,
    };
  }

  private getMetricValue(
    rule: MonitoringRule,
    aggregated: AggregatedMetric,
  ): number {
    // Use p95 for latency metrics, avg for rate/utilization metrics
    if (
      rule.metricName.includes('latency') ||
      rule.metricName.includes('responseTime') ||
      rule.metricName.includes('response_time')
    ) {
      return aggregated.p95 ?? aggregated.avg;
    }
    return aggregated.avg;
  }

  private compare(
    value: number,
    threshold: number,
    comparison: 'gt' | 'gte' | 'lt' | 'lte' | 'eq',
  ): boolean {
    switch (comparison) {
      case 'gt':
        return value > threshold;
      case 'gte':
        return value >= threshold;
      case 'lt':
        return value < threshold;
      case 'lte':
        return value <= threshold;
      case 'eq':
        return value === threshold;
      default:
        return false;
    }
  }

  private updateAlertState(
    alertKey: string,
    rule: MonitoringRule,
    existing: AlertState | undefined,
    breached: boolean,
    currentValue: number,
  ): void {
    const now = new Date();

    if (breached) {
      if (existing && existing.isActive) {
        // Already active, update timestamp and consecutive count
        existing.lastTriggeredAt = now;
        existing.consecutiveBreaches += 1;
        existing.currentValue = currentValue;
      } else {
        // Check dedup window - if recently resolved, don't re-alert immediately
        if (
          existing &&
          existing.lastResolvedAt &&
          now.getTime() - existing.lastResolvedAt.getTime() <
            rule.alertDedupWindowSeconds * 1000
        ) {
          // Still in dedup window, don't activate
          return;
        }
        // New alert
        this.alertStates.set(alertKey, {
          ruleId: rule.id,
          applicationId: '',
          isActive: true,
          firstTriggeredAt: now,
          lastTriggeredAt: now,
          dedupWindowSeconds: rule.alertDedupWindowSeconds,
          consecutiveBreaches: 1,
          currentValue,
          threshold: rule.threshold,
        });
      }
    } else {
      if (existing && existing.isActive) {
        // Resolve the alert
        existing.isActive = false;
        existing.lastResolvedAt = now;
        existing.consecutiveBreaches = 0;
      }
    }
  }

  isAlertActive(ruleId: string, metricName: string): boolean {
    const alertKey = `${ruleId}:${metricName}`;
    const state = this.alertStates.get(alertKey);
    return state ? state.isActive : false;
  }

  getActiveAlerts(): AlertState[] {
    return Array.from(this.alertStates.values()).filter((s) => s.isActive);
  }

  clearAlert(alertKey: string): void {
    this.alertStates.delete(alertKey);
  }
}
