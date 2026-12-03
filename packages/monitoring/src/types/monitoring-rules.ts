export type HealthStatus = 'healthy' | 'degraded' | 'unhealthy' | 'unknown';

export type MonitoringCategory =
  | 'api'
  | 'runtime'
  | 'database'
  | 'cache'
  | 'queue'
  | 'infrastructure';

export type MetricType = 'counter' | 'gauge' | 'histogram' | 'summary';

export interface MonitoringRule {
  id: string;
  name: string;
  category: MonitoringCategory;
  metricName: string;
  enabled: boolean;
  threshold: number;
  comparison: 'gt' | 'gte' | 'lt' | 'lte' | 'eq';
  evaluationWindowSeconds: number;
  minSamples: number;
  hysteresisMultiplier?: number; // 0.5-0.9, default 0.8
  alertDedupWindowSeconds: number;
}

export interface DefaultMonitoringRules {
  httpErrorRate: MonitoringRule;
  responseTime: MonitoringRule;
  memoryUsage: MonitoringRule;
  cpuUsage: MonitoringRule;
  eventLoopLag: MonitoringRule;
  dbConnections: MonitoringRule;
  dbQueryLatency: MonitoringRule;
  redisLatency: MonitoringRule;
  queueWaitingJobs: MonitoringRule;
  queueFailedJobs: MonitoringRule;
}

export const DEFAULT_MONITORING_RULES: DefaultMonitoringRules = {
  httpErrorRate: {
    id: 'httpErrorRate',
    name: 'HTTP Error Rate',
    category: 'api',
    metricName: 'http_error_rate',
    enabled: true,
    threshold: 5, // 5%
    comparison: 'gt',
    evaluationWindowSeconds: 300, // 5 minutes
    minSamples: 5,
    hysteresisMultiplier: 0.8,
    alertDedupWindowSeconds: 300,
  },
  responseTime: {
    id: 'responseTime',
    name: 'Response Time',
    category: 'api',
    metricName: 'http_response_time_p95',
    enabled: true,
    threshold: 2000, // 2 seconds
    comparison: 'gt',
    evaluationWindowSeconds: 300,
    minSamples: 5,
    hysteresisMultiplier: 0.8,
    alertDedupWindowSeconds: 300,
  },
  memoryUsage: {
    id: 'memoryUsage',
    name: 'Memory Usage',
    category: 'runtime',
    metricName: 'process_memory_usage_percent',
    enabled: true,
    threshold: 85, // 85%
    comparison: 'gt',
    evaluationWindowSeconds: 300,
    minSamples: 3,
    hysteresisMultiplier: 0.8,
    alertDedupWindowSeconds: 300,
  },
  cpuUsage: {
    id: 'cpuUsage',
    name: 'CPU Usage',
    category: 'runtime',
    metricName: 'process_cpu_usage_percent',
    enabled: true,
    threshold: 90, // 90%
    comparison: 'gt',
    evaluationWindowSeconds: 300,
    minSamples: 3,
    hysteresisMultiplier: 0.8,
    alertDedupWindowSeconds: 300,
  },
  eventLoopLag: {
    id: 'eventLoopLag',
    name: 'Event Loop Lag',
    category: 'runtime',
    metricName: 'event_loop_lag_ms',
    enabled: true,
    threshold: 100, // 100ms
    comparison: 'gt',
    evaluationWindowSeconds: 300,
    minSamples: 3,
    hysteresisMultiplier: 0.8,
    alertDedupWindowSeconds: 300,
  },
  dbConnections: {
    id: 'dbConnections',
    name: 'Database Connections',
    category: 'database',
    metricName: 'db_connection_pool_utilization_percent',
    enabled: true,
    threshold: 85,
    comparison: 'gt',
    evaluationWindowSeconds: 300,
    minSamples: 3,
    hysteresisMultiplier: 0.8,
    alertDedupWindowSeconds: 300,
  },
  dbQueryLatency: {
    id: 'dbQueryLatency',
    name: 'Database Query Latency',
    category: 'database',
    metricName: 'db_query_latency_p95_ms',
    enabled: true,
    threshold: 500,
    comparison: 'gt',
    evaluationWindowSeconds: 300,
    minSamples: 5,
    hysteresisMultiplier: 0.8,
    alertDedupWindowSeconds: 300,
  },
  redisLatency: {
    id: 'redisLatency',
    name: 'Redis Latency',
    category: 'cache',
    metricName: 'redis_latency_ms',
    enabled: true,
    threshold: 100,
    comparison: 'gt',
    evaluationWindowSeconds: 300,
    minSamples: 3,
    hysteresisMultiplier: 0.8,
    alertDedupWindowSeconds: 300,
  },
  queueWaitingJobs: {
    id: 'queueWaitingJobs',
    name: 'Queue Waiting Jobs',
    category: 'queue',
    metricName: 'queue_waiting_jobs_count',
    enabled: true,
    threshold: 100,
    comparison: 'gt',
    evaluationWindowSeconds: 300,
    minSamples: 3,
    hysteresisMultiplier: 0.8,
    alertDedupWindowSeconds: 300,
  },
  queueFailedJobs: {
    id: 'queueFailedJobs',
    name: 'Queue Failed Jobs',
    category: 'queue',
    metricName: 'queue_failed_jobs_count',
    enabled: true,
    threshold: 10,
    comparison: 'gt',
    evaluationWindowSeconds: 300,
    minSamples: 1,
    hysteresisMultiplier: 0.8,
    alertDedupWindowSeconds: 300,
  },
};

export interface MetricDataPoint {
  metricName: string;
  value: number;
  timestamp: Date;
  tags?: Record<string, string>;
}

export interface AggregatedMetric {
  metricName: string;
  count: number;
  sum: number;
  avg: number;
  min: number;
  max: number;
  p50?: number;
  p95?: number;
  p99?: number;
  windowStart: Date;
  windowEnd: Date;
}

export interface RuleEvaluationResult {
  ruleId: string;
  ruleName: string;
  category: MonitoringCategory;
  metricName: string;
  currentValue: number;
  threshold: number;
  comparison: 'gt' | 'gte' | 'lt' | 'lte' | 'eq';
  breached: boolean;
  status: HealthStatus;
  evaluationWindowSeconds: number;
  sampleCount: number;
  timestamp: Date;
  hysteresisApplied: boolean;
}

export interface AlertState {
  ruleId: string;
  applicationId: string;
  instanceId?: string;
  isActive: boolean;
  firstTriggeredAt: Date;
  lastTriggeredAt: Date;
  lastResolvedAt?: Date;
  dedupWindowSeconds: number;
  consecutiveBreaches: number;
  currentValue: number;
  threshold: number;
}
