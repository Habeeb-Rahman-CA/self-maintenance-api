import {
  MonitoringRulesEngine,
} from '../rules/monitoring-rules-engine';
import {
  HealthEvaluator,
} from '../health/health-evaluator';
import {
  DEFAULT_MONITORING_RULES,
  MonitoringRule,
  HealthStatus,
} from '../types/monitoring-rules';

describe('Monitoring Engine', () => {
  describe('MonitoringRulesEngine', () => {
    let engine: MonitoringRulesEngine;

    beforeEach(() => {
      engine = new MonitoringRulesEngine([
        DEFAULT_MONITORING_RULES.httpErrorRate,
        DEFAULT_MONITORING_RULES.responseTime,
        DEFAULT_MONITORING_RULES.memoryUsage,
      ]);
    });

    it('should aggregate metrics correctly', () => {
      const dataPoints = [
        { metricName: 'http_error_rate', value: 5, timestamp: new Date(), tags: {} },
        { metricName: 'http_error_rate', value: 10, timestamp: new Date(), tags: {} },
        { metricName: 'http_error_rate', value: 15, timestamp: new Date(), tags: {} },
      ];

      const start = new Date(Date.now() - 300000);
      const end = new Date();

      const aggregated = engine.aggregateMetrics(dataPoints, start, end);

      expect(aggregated.length).toBe(1);
      expect(aggregated[0].metricName).toBe('http_error_rate');
      expect(aggregated[0].count).toBe(3);
      expect(aggregated[0].avg).toBe(10);
      expect(aggregated[0].min).toBe(5);
      expect(aggregated[0].max).toBe(15);
    });

    it('should detect threshold breach', () => {
      const rule = DEFAULT_MONITORING_RULES.httpErrorRate;
      const aggregated = {
        metricName: 'http_error_rate',
        count: 3,
        sum: 30,
        avg: 10,
        min: 5,
        max: 15,
        windowStart: new Date(),
        windowEnd: new Date(),
      };

      const result = engine.evaluateRule(rule, aggregated);

      expect(result.breached).toBe(true);
      expect(result.status).toBe('unhealthy');
      expect(result.currentValue).toBe(10);
      expect(result.threshold).toBe(5);
    });

    it('should not breach when below threshold', () => {
      const rule = DEFAULT_MONITORING_RULES.httpErrorRate;
      const aggregated = {
        metricName: 'http_error_rate',
        count: 3,
        sum: 6,
        avg: 2,
        min: 1,
        max: 3,
        windowStart: new Date(),
        windowEnd: new Date(),
      };

      const result = engine.evaluateRule(rule, aggregated);

      expect(result.breached).toBe(false);
      expect(result.status).toBe('healthy');
    });

    it('should apply hysteresis when already alerting', () => {
      const rule = { ...DEFAULT_MONITORING_RULES.httpErrorRate, hysteresisMultiplier: 0.8 };
      engine.addRule(rule);

      const alertKey = `${rule.id}:http_error_rate`;

      // First breach - should trigger alert
      const aggregated1 = {
        metricName: 'http_error_rate',
        count: 3,
        sum: 30,
        avg: 10,
        min: 5,
        max: 15,
        windowStart: new Date(),
        windowEnd: new Date(),
      };

      const result1 = engine.evaluateRule(rule, aggregated1);
      expect(result1.breached).toBe(true);
      expect(engine.isAlertActive(rule.id, 'http_error_rate')).toBe(true);

      // Value drops below normal threshold but above hysteresis - should still be breached
      const aggregated2 = {
        metricName: 'http_error_rate',
        count: 3,
        sum: 12,
        avg: 4,
        min: 3,
        max: 5,
        windowStart: new Date(),
        windowEnd: new Date(),
      };

      const result2 = engine.evaluateRule(rule, aggregated2);
      expect(result2.breached).toBe(true); // Still breached due to hysteresis
      expect(result2.hysteresisApplied).toBe(true);
      expect(result2.threshold).toBe(5 * 0.8); // 4.0

      // Value drops below hysteresis - should resolve
      const aggregated3 = {
        metricName: 'http_error_rate',
        count: 3,
        sum: 6,
        avg: 2,
        min: 1,
        max: 3,
        windowStart: new Date(),
        windowEnd: new Date(),
      };

      const result3 = engine.evaluateRule(rule, aggregated3);
      expect(result3.breached).toBe(false);
      expect(engine.isAlertActive(rule.id, 'http_error_rate')).toBe(false);
    });

    it('should deduplicate alerts', () => {
      const rule = DEFAULT_MONITORING_RULES.httpErrorRate;
      const aggregated = {
        metricName: 'http_error_rate',
        count: 3,
        sum: 30,
        avg: 10,
        min: 5,
        max: 15,
        windowStart: new Date(),
        windowEnd: new Date(),
      };

      const result1 = engine.evaluateRule(rule, aggregated);
      expect(result1.breached).toBe(true);

      const result2 = engine.evaluateRule(rule, aggregated);
      expect(result2.breached).toBe(true);
      expect(result2.hysteresisApplied).toBe(true);
    });

    it('should handle empty metrics gracefully', () => {
      const aggregated = engine.aggregateMetrics([], new Date(), new Date());
      expect(aggregated.length).toBe(0);
    });
  });

  describe('HealthEvaluator', () => {
    let evaluator: HealthEvaluator;
    let engine: MonitoringRulesEngine;

    beforeEach(() => {
      engine = new MonitoringRulesEngine([
        DEFAULT_MONITORING_RULES.httpErrorRate,
        DEFAULT_MONITORING_RULES.responseTime,
      ]);
      evaluator = new HealthEvaluator(engine);
    });

    it('should return healthy when no breaches', () => {
      const results = [
        { ...DEFAULT_MONITORING_RULES.httpErrorRate, breached: false, status: 'healthy' as HealthStatus },
        { ...DEFAULT_MONITORING_RULES.responseTime, breached: false, status: 'healthy' as HealthStatus },
      ] as any[];

      const health = evaluator.evaluateApplicationHealth('app-1', undefined, results);

      expect(health.overallStatus).toBe('healthy');
      expect(health.categoryStatuses.api).toBe('healthy');
    });

    it('should return unhealthy when critical breach', () => {
      const results = [
        {
          ...DEFAULT_MONITORING_RULES.httpErrorRate,
          breached: true,
          status: 'unhealthy' as HealthStatus,
          category: 'api',
        },
      ] as any[];

      const health = evaluator.evaluateApplicationHealth('app-1', undefined, results);

      expect(health.overallStatus).toBe('unhealthy');
      expect(health.categoryStatuses.api).toBe('unhealthy');
    });

    it('should return degraded when moderate breach', () => {
      const results = [
        {
          ...DEFAULT_MONITORING_RULES.responseTime,
          breached: true,
          status: 'degraded' as HealthStatus,
          category: 'api',
        },
      ] as any[];

      const health = evaluator.evaluateApplicationHealth('app-1', undefined, results);

      expect(health.overallStatus).toBe('degraded');
    });

    it('should return unknown when no results', () => {
      const health = evaluator.evaluateApplicationHealth('app-1', undefined, []);

      expect(health.overallStatus).toBe('unknown');
    });

    it('should combine multiple evaluations correctly', () => {
      const eval1 = {
        applicationId: 'app-1',
        overallStatus: 'healthy' as HealthStatus,
        categoryStatuses: {
          api: 'healthy' as HealthStatus,
          runtime: 'healthy' as HealthStatus,
          database: 'healthy' as HealthStatus,
          cache: 'healthy' as HealthStatus,
          queue: 'healthy' as HealthStatus,
          infrastructure: 'healthy' as HealthStatus,
        },
        ruleResults: [],
        evaluatedAt: new Date(),
        evaluationWindowSeconds: 300,
      };

      const eval2 = {
        applicationId: 'app-1',
        overallStatus: 'unhealthy' as HealthStatus,
        categoryStatuses: {
          api: 'unhealthy' as HealthStatus,
          runtime: 'healthy' as HealthStatus,
          database: 'healthy' as HealthStatus,
          cache: 'healthy' as HealthStatus,
          queue: 'healthy' as HealthStatus,
          infrastructure: 'healthy' as HealthStatus,
        },
        ruleResults: [],
        evaluatedAt: new Date(),
        evaluationWindowSeconds: 300,
      };

      const combined = evaluator.combineEvaluations([eval1, eval2]);

      expect(combined.overallStatus).toBe('unhealthy');
    });

    it('should correctly identify health states', () => {
      expect(evaluator.isHealthy('healthy')).toBe(true);
      expect(evaluator.isHealthy('unhealthy')).toBe(false);
      expect(evaluator.isDegraded('degraded')).toBe(true);
      expect(evaluator.isUnhealthy('unhealthy')).toBe(true);
      expect(evaluator.isUnknown('unknown')).toBe(true);
    });
  });

  describe('DefaultMonitoringRules', () => {
    it('should have all expected rules', () => {
      expect(DEFAULT_MONITORING_RULES.httpErrorRate.enabled).toBe(true);
      expect(DEFAULT_MONITORING_RULES.httpErrorRate.threshold).toBe(5);
      expect(DEFAULT_MONITORING_RULES.httpErrorRate.evaluationWindowSeconds).toBe(300);

      expect(DEFAULT_MONITORING_RULES.responseTime.enabled).toBe(true);
      expect(DEFAULT_MONITORING_RULES.responseTime.threshold).toBe(2000);

      expect(DEFAULT_MONITORING_RULES.memoryUsage.enabled).toBe(true);
      expect(DEFAULT_MONITORING_RULES.memoryUsage.threshold).toBe(85);

      expect(DEFAULT_MONITORING_RULES.cpuUsage.enabled).toBe(true);
      expect(DEFAULT_MONITORING_RULES.cpuUsage.threshold).toBe(90);
    });

    it('should have correct categories', () => {
      expect(DEFAULT_MONITORING_RULES.httpErrorRate.category).toBe('api');
      expect(DEFAULT_MONITORING_RULES.memoryUsage.category).toBe('runtime');
      expect(DEFAULT_MONITORING_RULES.dbConnections.category).toBe('database');
      expect(DEFAULT_MONITORING_RULES.redisLatency.category).toBe('cache');
      expect(DEFAULT_MONITORING_RULES.queueWaitingJobs.category).toBe('queue');
    });
  });

  describe('MonitoringRule validation', () => {
    it('should validate rule fields', () => {
      const rule: MonitoringRule = {
        id: 'test-rule',
        name: 'Test Rule',
        category: 'api',
        metricName: 'test_metric',
        enabled: true,
        threshold: 100,
        comparison: 'gt',
        evaluationWindowSeconds: 300,
        minSamples: 5,
        hysteresisMultiplier: 0.8,
        alertDedupWindowSeconds: 300,
      };

      expect(rule.id).toBe('test-rule');
      expect(rule.enabled).toBe(true);
      expect(rule.comparison).toBe('gt');
      expect(rule.hysteresisMultiplier).toBe(0.8);
    });
  });
});
