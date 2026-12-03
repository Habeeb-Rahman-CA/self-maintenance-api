import {
  RecoveryAction,
  RecoveryActionHandler,
  RecoveryContext,
  RecoveryResult,
  RiskLevel,
} from '../types';

export const activateCircuitBreakerAction: RecoveryAction = {
  id: 'activate_circuit_breaker',
  name: 'Activate Circuit Breaker',
  description: 'Activate circuit breaker to prevent calls to a failing service',
  riskLevel: 'medium',
  requiresApproval: false,
  parameters: {
    type: 'object',
    properties: {
      serviceName: { type: 'string', description: 'Name of the service to protect' },
      durationSeconds: { type: 'number', description: 'How long to keep circuit open' },
    },
    required: ['serviceName'],
  },
  preconditions: {
    serviceMustExist: true,
  },
  timeoutSeconds: 30,
  rollbackProcedure: 'Deactivate circuit breaker to restore traffic',
  isActive: true,
};

export class ActivateCircuitBreakerHandler implements RecoveryActionHandler {
  async execute(context: RecoveryContext): Promise<RecoveryResult> {
    const startTime = Date.now();
    const serviceName = (context.parameters as any)?.serviceName;
    const durationSeconds = (context.parameters as any)?.durationSeconds || 300;

    try {
      this.logAction(context, `Activating circuit breaker for ${serviceName} (${durationSeconds}s)`);

      await this.activateCircuitBreaker(serviceName, durationSeconds);

      return {
        success: true,
        output: { serviceName, durationSeconds, activated: true },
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
    return Boolean(p.serviceName && typeof p.serviceName === 'string');
  }

  async checkPreconditions(context: RecoveryContext): Promise<boolean> {
    return true;
  }

  async rollback(context: RecoveryContext, result: RecoveryResult): Promise<boolean> {
    this.logAction(context, `Deactivating circuit breaker for ${(context.parameters as any)?.serviceName}`);
    // In production: deactivate circuit breaker
    return true;
  }

  private async activateCircuitBreaker(serviceName: string, durationSeconds: number): Promise<void> {
    // Integration point with circuit breaker library
  }

  private logAction(context: RecoveryContext, message: string): void {
    console.log(`[Recovery] ${context.actionName}: ${message}`);
  }
}
