import { Module, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { RecoveryExecutionService } from './recovery-execution.service';
import { ApprovalsModule } from '../approvals/approvals.module';
import {
  recoveryActionRegistry,
  DEFAULT_RECOVERY_ACTIONS,
} from '@bilet/recovery-engine';

@Module({
  imports: [ApprovalsModule],
  providers: [RecoveryExecutionService, PrismaService],
  exports: [RecoveryExecutionService],
})
export class RecoveryModule implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async onModuleInit() {
    // Register default recovery actions
    for (const { action, handler } of DEFAULT_RECOVERY_ACTIONS) {
      recoveryActionRegistry.register(action, handler);
    }

    // Seed default recovery policies if none exist
    await this.seedDefaultPolicies();
  }

  private async seedDefaultPolicies() {
    const existing = await this.prisma.recoveryAction.findFirst();
    if (existing) {
      return; // Already seeded
    }

    // Create default recovery actions in the database
    for (const { action } of DEFAULT_RECOVERY_ACTIONS) {
      await this.prisma.recoveryAction.create({
        data: {
          name: action.name,
          description: action.description ?? undefined,
          riskLevel: action.riskLevel,
          requiresApproval: action.requiresApproval,
          parameters: (action.parameters ?? {}) as Prisma.InputJsonValue,
          preconditions: (action.preconditions ?? {}) as Prisma.InputJsonValue,
          timeoutSeconds: action.timeoutSeconds,
          rollbackProcedure: action.rollbackProcedure ?? undefined,
          isActive: action.isActive,
        },
      });
    }
  }
}
