import {
  RecoveryAction,
  RecoveryActionHandler,
  RecoveryContext,
  RecoveryResult,
  RiskLevel,
} from '../types';

export class RecoveryActionRegistry {
  private actions: Map<string, RecoveryAction> = new Map();
  private handlers: Map<string, RecoveryActionHandler> = new Map();

  register(action: RecoveryAction, handler: RecoveryActionHandler): void {
    this.actions.set(action.id, action);
    this.handlers.set(action.id, handler);
  }

  unregister(actionId: string): void {
    this.actions.delete(actionId);
    this.handlers.delete(actionId);
  }

  getAction(actionId: string): RecoveryAction | undefined {
    return this.actions.get(actionId);
  }

  getHandler(actionId: string): RecoveryActionHandler | undefined {
    return this.handlers.get(actionId);
  }

  getAllActions(): RecoveryAction[] {
    return Array.from(this.actions.values());
  }

  getActionsByRiskLevel(riskLevel: RiskLevel): RecoveryAction[] {
    return Array.from(this.actions.values()).filter(
      (a) => a.riskLevel === riskLevel,
    );
  }

  getActionsRequiringApproval(): RecoveryAction[] {
    return Array.from(this.actions.values()).filter((a) => a.requiresApproval);
  }

  hasAction(actionId: string): boolean {
    return this.actions.has(actionId);
  }

  hasHandler(actionId: string): boolean {
    return this.handlers.has(actionId);
  }
}

export const recoveryActionRegistry = new RecoveryActionRegistry();
