export type RecoveryActionId = string;

export type RiskLevel = 'low' | 'medium' | 'high';

export type RecoveryExecutionStatus =
  | 'pending'
  | 'approved'
  | 'executing'
  | 'executed'
  | 'failed'
  | 'rejected'
  | 'expired'
  | 'rolled_back';

export type ApprovalDecision = 'approved' | 'rejected';

export type MaintenanceCommandStatus =
  | 'pending'
  | 'retrieved'
  | 'executing'
  | 'completed'
  | 'failed'
  | 'expired'
  | 'cancelled';

export interface RecoveryContext {
  executionId: string;
  incidentId: string;
  applicationId: string;
  instanceId?: string;
  actionId: string;
  actionName: string;
  parameters: Record<string, unknown>;
  traceId?: string;
  actorId?: string;
}

export interface RecoveryResult {
  success: boolean;
  output?: Record<string, unknown>;
  errorMessage?: string;
  executionTimeMs: number;
  healthCheckPassed: boolean;
  rollbackRequired: boolean;
}

export interface RecoveryAction {
  id: RecoveryActionId;
  name: string;
  description?: string;
  riskLevel: RiskLevel;
  requiresApproval: boolean;
  parameters?: Record<string, unknown>; // JSON schema for parameters
  preconditions?: Record<string, unknown>; // conditions that must be met
  timeoutSeconds: number;
  rollbackProcedure?: string;
  isActive: boolean;
}

export interface RecoveryActionHandler {
  execute(context: RecoveryContext): Promise<RecoveryResult>;
  validateParameters?(parameters: Record<string, unknown>): boolean;
  checkPreconditions?(context: RecoveryContext): Promise<boolean>;
  rollback?(context: RecoveryContext, result: RecoveryResult): Promise<boolean>;
}

export interface MaintenanceCommandInput {
  commandId: string;
  applicationId: string;
  instanceId?: string;
  action: string;
  parameters?: Record<string, unknown>;
  expiresAt: Date;
}

export interface MaintenanceCommandOutput {
  commandId: string;
  action: string;
  parameters: Record<string, unknown>;
  expiresAt: Date;
  signature: string;
}

export interface ApprovalRequest {
  executionId: string;
  incidentId: string;
  applicationId: string;
  action: string;
  parameters: Record<string, unknown>;
  riskLevel: RiskLevel;
  requestedBy: string;
  requestedAt: Date;
  decision?: ApprovalDecision;
  decidedBy?: string;
  decidedAt?: Date;
  comment?: string;
}

export interface RecoveryPolicyInput {
  applicationId: string;
  name: string;
  description?: string;
  actionId?: string;
  action: string;
  conditions: Record<string, unknown>;
  parameters?: Record<string, unknown>;
  autoApprove?: boolean;
  maxAttempts?: number;
  cooldownSeconds?: number;
}

export interface HealthSnapshot {
  timestamp: Date;
  overallStatus: string;
  categoryStatuses: Record<string, string>;
  metrics: Array<{
    metricName: string;
    value: number;
  }>;
}

export interface ExecutionVerification {
  executionId: string;
  preExecutionSnapshot: HealthSnapshot;
  postExecutionSnapshot?: HealthSnapshot;
  executionResult: RecoveryResult;
  verified: boolean;
  verificationNotes?: string;
}
