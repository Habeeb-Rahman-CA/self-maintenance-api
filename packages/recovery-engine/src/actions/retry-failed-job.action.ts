import {
  RecoveryAction,
  RecoveryActionHandler,
  RecoveryContext,
  RecoveryResult,
  RiskLevel,
} from '../types';

export const retryFailedJobAction: RecoveryAction = {
  id: 'retry_failed_job',
  name: 'Retry Failed Job',
  description: 'Retry a failed background job in the queue',
  riskLevel: 'low',
  requiresApproval: false,
  parameters: {
    type: 'object',
    properties: {
      jobId: { type: 'string', description: 'ID of the failed job to retry' },
      queueName: { type: 'string', description: 'Name of the queue' },
    },
    required: ['jobId'],
  },
  preconditions: {
    queueMustBeAvailable: true,
  },
  timeoutSeconds: 120,
  rollbackProcedure: 'No rollback needed - retry is idempotent',
  isActive: true,
};

export class RetryFailedJobHandler implements RecoveryActionHandler {
  async execute(context: RecoveryContext): Promise<RecoveryResult> {
    const startTime = Date.now();
    const jobId = (context.parameters as any)?.jobId;
    const queueName = (context.parameters as any)?.queueName || 'default';

    try {
      // In production, this would call the queue API (BullMQ, RabbitMQ, etc.)
      // to retry the failed job
      this.logAction(context, `Retrying job ${jobId} in queue ${queueName}`);

      // Simulate job retry
      await this.retryJob(queueName, jobId);

      return {
        success: true,
        output: { jobId, queueName, retried: true },
        executionTimeMs: Date.now() - startTime,
        healthCheckPassed: true,
        rollbackRequired: false,
      };
    } catch (err) {
      return {
        success: false,
        errorMessage: (err as Error).message,
        executionTimeMs: Date.now() - startTime,
        healthCheckPassed: false,
        rollbackRequired: false,
      };
    }
  }

  validateParameters(parameters: Record<string, unknown>): boolean {
    const p = parameters as any;
    return Boolean(p.jobId && typeof p.jobId === 'string');
  }

  async checkPreconditions(context: RecoveryContext): Promise<boolean> {
    // Check if queue is available
    return true; // In production, check queue health
  }

  async rollback(context: RecoveryContext, result: RecoveryResult): Promise<boolean> {
    // No rollback needed - retry is idempotent
    return true;
  }

  private async retryJob(queueName: string, jobId: string): Promise<void> {
    // Integration point with BullMQ or other queue system
    // In production: await queue.retryJob(jobId)
  }

  private logAction(context: RecoveryContext, message: string): void {
    console.log(`[Recovery] ${context.actionName}: ${message}`);
  }
}
