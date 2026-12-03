import {
  MonitoringCategory,
  HealthStatus,
  RuleEvaluationResult,
  AlertState,
} from './monitoring-rules';

export interface HealthEvaluationResult {
  applicationId: string;
  instanceId?: string;
  overallStatus: HealthStatus;
  categoryStatuses: Record<MonitoringCategory, HealthStatus>;
  ruleResults: RuleEvaluationResult[];
  evaluatedAt: Date;
  evaluationWindowSeconds: number;
}
