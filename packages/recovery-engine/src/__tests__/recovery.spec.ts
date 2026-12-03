import {
  recoveryActionRegistry,
  RecoveryAction,
  RecoveryActionHandler,
  RecoveryContext,
  RecoveryResult,
  RiskLevel,
} from '../index';

describe('Recovery Engine', () => {
  describe('RecoveryActionRegistry', () => {
    beforeEach(() => {
      // Clear any existing registrations
      // Note: registry is a singleton, so we need to be careful
    });

    it('should register and retrieve actions', () => {
      const testAction: RecoveryAction = {
        id: 'test_action',
        name: 'Test Action',
        description: 'A test recovery action',
        riskLevel: 'low',
        requiresApproval: false,
        parameters: {},
        timeoutSeconds: 60,
        isActive: true,
      };

      const testHandler: RecoveryActionHandler = {
        execute: async (): Promise<RecoveryResult> => ({
          success: true,
          executionTimeMs: 100,
          healthCheckPassed: true,
          rollbackRequired: false,
        }),
      };

      recoveryActionRegistry.register(testAction, testHandler);

      expect(recoveryActionRegistry.hasAction('test_action')).toBe(true);
      expect(recoveryActionRegistry.hasHandler('test_action')).toBe(true);

      const retrievedAction = recoveryActionRegistry.getAction('test_action');
      expect(retrievedAction).toBe(testAction);

      const retrievedHandler = recoveryActionRegistry.getHandler('test_action');
      expect(retrievedHandler).toBe(testHandler);
    });

    it('should return false for unregistered actions', () => {
      expect(recoveryActionRegistry.hasAction('nonexistent_action')).toBe(false);
      expect(recoveryActionRegistry.hasHandler('nonexistent_action')).toBe(false);
      expect(recoveryActionRegistry.getAction('nonexistent_action')).toBeUndefined();
      expect(recoveryActionRegistry.getHandler('nonexistent_action')).toBeUndefined();
    });

    it('should filter actions by risk level', () => {
      const lowRiskAction: RecoveryAction = {
        id: 'low_risk',
        name: 'Low Risk',
        riskLevel: 'low',
        requiresApproval: false,
        timeoutSeconds: 60,
        isActive: true,
      };
      const lowHandler: RecoveryActionHandler = {
        execute: async () => ({
          success: true,
          executionTimeMs: 100,
          healthCheckPassed: true,
          rollbackRequired: false,
        }),
      };

      const highRiskAction: RecoveryAction = {
        id: 'high_risk',
        name: 'High Risk',
        riskLevel: 'high',
        requiresApproval: true,
        timeoutSeconds: 300,
        isActive: true,
      };
      const highHandler: RecoveryActionHandler = {
        execute: async () => ({
          success: true,
          executionTimeMs: 100,
          healthCheckPassed: true,
          rollbackRequired: false,
        }),
      };

      recoveryActionRegistry.register(lowRiskAction, lowHandler);
      recoveryActionRegistry.register(highRiskAction, highHandler);

      const lowActions = recoveryActionRegistry.getActionsByRiskLevel('low');
      const highActions = recoveryActionRegistry.getActionsByRiskLevel('high');

      expect(lowActions.some(a => a.id === 'low_risk')).toBe(true);
      expect(highActions.some(a => a.id === 'high_risk')).toBe(true);
      expect(lowActions.some(a => a.id === 'high_risk')).toBe(false);
    });

    it('should filter actions requiring approval', () => {
      const approvalRequired: RecoveryAction = {
        id: 'approval_req',
        name: 'Approval Required',
        riskLevel: 'high',
        requiresApproval: true,
        timeoutSeconds: 300,
        isActive: true,
      };
      const approvalHandler: RecoveryActionHandler = {
        execute: async () => ({
          success: true,
          executionTimeMs: 100,
          healthCheckPassed: true,
          rollbackRequired: false,
        }),
      };

      const noApproval: RecoveryAction = {
        id: 'no_approval',
        name: 'No Approval',
        riskLevel: 'low',
        requiresApproval: false,
        timeoutSeconds: 60,
        isActive: true,
      };
      const noApprovalHandler: RecoveryActionHandler = {
        execute: async () => ({
          success: true,
          executionTimeMs: 100,
          healthCheckPassed: true,
          rollbackRequired: false,
        }),
      };

      recoveryActionRegistry.register(approvalRequired, approvalHandler);
      recoveryActionRegistry.register(noApproval, noApprovalHandler);

      const approvalActions = recoveryActionRegistry.getActionsRequiringApproval();

      expect(approvalActions.some(a => a.id === 'approval_req')).toBe(true);
      expect(approvalActions.some(a => a.id === 'no_approval')).toBe(false);
    });

    it('should unregister actions', () => {
      const action: RecoveryAction = {
        id: 'temp_action',
        name: 'Temp Action',
        riskLevel: 'low',
        requiresApproval: false,
        timeoutSeconds: 60,
        isActive: true,
      };
      const handler: RecoveryActionHandler = {
        execute: async () => ({
          success: true,
          executionTimeMs: 100,
          healthCheckPassed: true,
          rollbackRequired: false,
        }),
      };

      recoveryActionRegistry.register(action, handler);
      expect(recoveryActionRegistry.hasAction('temp_action')).toBe(true);

      recoveryActionRegistry.unregister('temp_action');
      expect(recoveryActionRegistry.hasAction('temp_action')).toBe(false);
      expect(recoveryActionRegistry.hasHandler('temp_action')).toBe(false);
    });
  });

  describe('Recovery Action Validation', () => {
    const validAction: RecoveryAction = {
      id: 'valid_action',
      name: 'Valid Action',
      description: 'A valid recovery action',
      riskLevel: 'medium',
      requiresApproval: true,
      parameters: { type: 'object', properties: {} },
      preconditions: {},
      timeoutSeconds: 300,
      rollbackProcedure: 'Rollback procedure',
      isActive: true,
    };

    it('should have required fields', () => {
      expect(validAction.id).toBeDefined();
      expect(validAction.name).toBeDefined();
      expect(validAction.riskLevel).toBeDefined();
      expect(validAction.timeoutSeconds).toBeGreaterThan(0);
    });

    it('should have valid risk levels', () => {
      const validLevels: RiskLevel[] = ['low', 'medium', 'high'];
      expect(validLevels).toContain(validAction.riskLevel);
    });

    it('should have valid timeout', () => {
      expect(validAction.timeoutSeconds).toBeGreaterThan(0);
      expect(validAction.timeoutSeconds).toBeLessThanOrEqual(3600);
    });
  });

  describe('RecoveryResult validation', () => {
    const validResult: RecoveryResult = {
      success: true,
      executionTimeMs: 1500,
      healthCheckPassed: true,
      rollbackRequired: false,
    };

    const failedResult: RecoveryResult = {
      success: false,
      errorMessage: 'Connection refused',
      executionTimeMs: 5000,
      healthCheckPassed: false,
      rollbackRequired: true,
    };

    it('should have required fields', () => {
      expect(validResult.success).toBeDefined();
      expect(validResult.executionTimeMs).toBeDefined();
      expect(validResult.healthCheckPassed).toBeDefined();
      expect(validResult.rollbackRequired).toBeDefined();
    });

    it('should represent failed recovery', () => {
      expect(failedResult.success).toBe(false);
      expect(failedResult.errorMessage).toBeDefined();
      expect(failedResult.rollbackRequired).toBe(true);
    });

    it('should track execution time', () => {
      expect(validResult.executionTimeMs).toBeGreaterThan(0);
    });
  });

  describe('RecoveryContext', () => {
    const context: RecoveryContext = {
      executionId: 'exec-123',
      incidentId: 'inc-456',
      applicationId: 'app-789',
      instanceId: 'inst-01',
      actionId: 'retry_failed_job',
      actionName: 'Retry Failed Job',
      parameters: { jobId: 'job-1' },
      traceId: 'trace-abc',
      actorId: 'user-1',
    };

    it('should have required context fields', () => {
      expect(context.executionId).toBeDefined();
      expect(context.incidentId).toBeDefined();
      expect(context.applicationId).toBeDefined();
      expect(context.actionId).toBeDefined();
      expect(context.actionName).toBeDefined();
    });

    it('should support optional fields', () => {
      expect(context.instanceId).toBeDefined();
      expect(context.traceId).toBeDefined();
      expect(context.actorId).toBeDefined();
      expect(context.parameters).toBeDefined();
    });
  });

  describe('Risk Level validation', () => {
    it('should validate all risk levels', () => {
      const levels: RiskLevel[] = ['low', 'medium', 'high'];
      expect(levels).toHaveLength(3);
      expect(levels).toContain('low');
      expect(levels).toContain('medium');
      expect(levels).toContain('high');
    });
  });

  describe('Handler interface compliance', () => {
    const handler: RecoveryActionHandler = {
      execute: async (context: RecoveryContext): Promise<RecoveryResult> => {
        return {
          success: true,
          output: { processed: true },
          executionTimeMs: 100,
          healthCheckPassed: true,
          rollbackRequired: false,
        };
      },
      validateParameters: (params: Record<string, unknown>): boolean => {
        return params.jobId !== undefined;
      },
      checkPreconditions: async (context: RecoveryContext): Promise<boolean> => {
        return true;
      },
      rollback: async (context: RecoveryContext, result: RecoveryResult): Promise<boolean> => {
        return true;
      },
    };

    it('should implement all handler methods', () => {
      expect(typeof handler.execute).toBe('function');
      expect(typeof handler.validateParameters).toBe('function');
      expect(typeof handler.checkPreconditions).toBe('function');
      expect(typeof handler.rollback).toBe('function');
    });

    it('should validate parameters correctly', () => {
      expect(handler.validateParameters({ jobId: 'job-1' })).toBe(true);
      expect(handler.validateParameters({})).toBe(false);
      expect(handler.validateParameters({ jobId: undefined })).toBe(false);
    });
  });
});
