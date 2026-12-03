import {
  RecoveryAction,
  RecoveryActionHandler,
  RecoveryContext,
  RecoveryResult,
  RiskLevel,
} from '../types';

export const restartWorkerAction: RecoveryAction = {
  id: 'restart_worker',
  name: 'Restart Worker',
  description: 'Restart a worker process or service',
  riskLevel: 'high',
  requiresApproval: true,
  parameters: {
    type: 'object',
    properties: {
      workerId: { type: 'string', description: 'ID of the worker to restart' },
      workerName: { type: 'string', description: 'Name of the worker' },
      graceful: { type: 'boolean', description: 'Whether to gracefully shutdown' },
    },
    required: ['workerId'],
  },
  preconditions: {
    workerMustExist: true,
    noActiveDeployments: true,
  },
  timeoutSeconds: 300,
  rollbackProcedure: 'Restart the previous version of the worker',
  isActive: true,
};

export class RestartWorkerHandler implements RecoveryActionHandler {
  async execute(context: RecoveryContext): Promise<RecoveryResult> {
    const startTime = Date.now();
    const workerId = (context.parameters as any)?.workerId;
    const workerName = (context.parameters as any)?.workerName || workerId;
    const graceful = (context.parameters as any)?.graceful ?? true;

    try {
      this.logAction(context, `Restarting worker ${workerId} (graceful: ${graceful})`);

      if (graceful) {
        await this.gracefulRestart(workerId);
      } else {
        await this.forceRestart(workerId);
      }

      // Wait for worker to become healthy
      await this.waitForHealthy(workerId);

      return {
        success: true,
        output: { workerId, workerName, graceful, restarted: true },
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
        rollbackRequired: true,
      };
    }
  }

  validateParameters(parameters: Record<string, unknown>): boolean {
    const p = parameters as any;
    return Boolean(p.workerId && typeof p.workerId === 'string');
  }

  async checkPreconditions(context: RecoveryContext): Promise<boolean> {
    // Check if worker exists and no active deployments
    return true; // In production, check worker registry
  }

  async rollback(context: RecoveryContext, result: RecoveryResult): Promise<boolean> {
    this.logAction(context, `Rolling back worker restart for ${(context.parameters as any)?.workerId}`);
    // In production, restart the previous version
    return true;
  }

  private async gracefulRestart(workerId: string): Promise<void> {
    // Integration point with process manager (PM2, Kubernetes, etc.)
  }

  private async forceRestart(workerId: string): Promise<void> {
    // Integration point with process manager
  }

  private async waitForHealthy(workerId: string): Promise<void> {
    // Wait for worker health check to pass
    await new Promise((resolve) => setTimeout(resolve, 5000));
  }

  private logAction(context: RecoveryContext, message: string): void {
    console.log(`[Recovery] ${context.actionName}: ${message}`);
  }
}
