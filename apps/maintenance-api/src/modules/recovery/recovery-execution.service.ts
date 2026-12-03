import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import {
  recoveryActionRegistry,
  RiskLevel,
} from '@bilet/recovery-engine';
import { ApprovalService } from '../approvals/approvals.service';

@Injectable()
export class RecoveryExecutionService {
  private readonly logger = new Logger(RecoveryExecutionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly approvalService: ApprovalService,
  ) {}

  async createRecoveryExecution(
    incidentId: string,
    applicationId: string,
    instanceId: string | undefined,
    actionId: string,
    parameters: Record<string, unknown>,
    triggeredBy: string,
  ): Promise<{
    executionId: string;
    status: string;
    requiresApproval: boolean;
  }> {
    const action = recoveryActionRegistry.getAction(actionId);

    if (!action) {
      throw new BadRequestException(`Unknown recovery action: ${actionId}`);
    }

    if (!action.isActive) {
      throw new BadRequestException(`Recovery action ${actionId} is not active`);
    }

    // Check if there's an existing pending execution for this incident and action
    const existing = await this.prisma.recoveryExecution.findFirst({
      where: {
        incidentId,
        action: action.name,
        status: { in: ['pending', 'approved', 'executing'] },
      },
    });

    if (existing) {
      return {
        executionId: existing.id,
        status: existing.status,
        requiresApproval: action.requiresApproval,
      };
    }

    // Cooldown check
    const policy = await this.prisma.recoveryPolicy.findFirst({
      where: { applicationId, action: action.name, isActive: true },
      orderBy: { updatedAt: 'desc' },
    });

    if (policy?.cooldownSeconds) {
      const recentExecution = await this.prisma.recoveryExecution.findFirst({
        where: {
          incidentId,
          action: action.name,
          status: 'executed',
          executedAt: {
            gte: new Date(Date.now() - policy.cooldownSeconds * 1000),
          },
        },
      });

      if (recentExecution) {
        throw new BadRequestException(
          `Action ${action.name} is in cooldown period`,
        );
      }
    }

    // Create the recovery execution
    const execution = await this.prisma.recoveryExecution.create({
      data: {
        incidentId,
        actionId: action.id,
        action: action.name,
        parameters: parameters as Prisma.InputJsonValue,
        status: 'pending',
        executedBy: triggeredBy,
        actorId: triggeredBy,
      },
      include: {
        incident: true,
      },
    });

    // Determine if approval is required
    if (action.requiresApproval && !policy?.autoApprove) {
      // Create approval request
      await this.approvalService.createApprovalRequest(
        execution.id,
        incidentId,
        applicationId,
        action.name,
        parameters,
        action.riskLevel as 'low' | 'medium' | 'high',
        triggeredBy,
      );

      return {
        executionId: execution.id,
        status: 'pending',
        requiresApproval: true,
      };
    }

    // Auto-approve
    await this.prisma.recoveryExecution.update({
      where: { id: execution.id },
      data: { status: 'approved' },
    });

    return {
      executionId: execution.id,
      status: 'approved',
      requiresApproval: false,
    };
  }

  async approveExecution(
    executionId: string,
    approverId: string,
    comment?: string,
  ): Promise<void> {
    const execution = await this.prisma.recoveryExecution.findUnique({
      where: { id: executionId },
    });

    if (!execution) {
      throw new NotFoundException(`Recovery execution ${executionId} not found`);
    }

    if (execution.status !== 'pending') {
      throw new BadRequestException(
        `Execution ${executionId} is already ${execution.status}`,
      );
    }

    await this.approvalService.approve(executionId, approverId, comment);
  }

  async rejectExecution(
    executionId: string,
    approverId: string,
    comment?: string,
  ): Promise<void> {
    const execution = await this.prisma.recoveryExecution.findUnique({
      where: { id: executionId },
    });

    if (!execution) {
      throw new NotFoundException(`Recovery execution ${executionId} not found`);
    }

    if (execution.status !== 'pending') {
      throw new BadRequestException(
        `Execution ${executionId} is already ${execution.status}`,
      );
    }

    await this.approvalService.reject(executionId, approverId, comment);
  }

  async getPendingCommands(
    applicationId: string,
    instanceId?: string,
  ): Promise<Array<{
    commandId: string;
    action: string;
    parameters: Record<string, unknown>;
    expiresAt: Date;
  }>> {
    const commands = await this.prisma.maintenanceCommand.findMany({
      where: {
        applicationId,
        ...(instanceId ? { instanceId } : {}),
        status: 'pending',
        expiresAt: { gte: new Date() },
      },
      orderBy: { expiresAt: 'asc' },
    });

    return commands.map((c) => ({
      commandId: c.commandId,
      action: c.action,
      parameters: (c.parameters as Record<string, unknown>) || {},
      expiresAt: c.expiresAt,
    }));
  }

  async createMaintenanceCommand(
    applicationId: string,
    instanceId: string | undefined,
    executionId: string,
    action: string,
    parameters: Record<string, unknown>,
    expiresInSeconds: number = 3600,
  ): Promise<string> {
    const commandId = `cmd_${Date.now()}_${Math.random().toString(36).slice(2)}`;

    await this.prisma.maintenanceCommand.create({
      data: {
        commandId,
        applicationId,
        instanceId,
        action,
        parameters: parameters as Prisma.InputJsonValue,
        status: 'pending',
        expiresAt: new Date(Date.now() + expiresInSeconds * 1000),
      },
    });

    // Link command to execution
    await this.prisma.recoveryExecution.update({
      where: { id: executionId },
      data: { commandId },
    });

    return commandId;
  }

  async markCommandRetrieved(commandId: string): Promise<void> {
    const cmd = await this.prisma.maintenanceCommand.findFirst({
      where: { commandId },
    });
    if (cmd) {
      await this.prisma.maintenanceCommand.update({
        where: { id: cmd.id },
        data: {
          status: 'retrieved',
          retrievedAt: new Date(),
        },
      });
    }
  }

  async markCommandExecuted(
    commandId: string,
    result: Record<string, unknown>,
    success: boolean,
    errorMessage?: string,
  ): Promise<void> {
    const cmd = await this.prisma.maintenanceCommand.findFirst({
      where: { commandId },
    });
    if (cmd) {
      await this.prisma.maintenanceCommand.update({
        where: { id: cmd.id },
        data: {
          status: success ? 'completed' : 'failed',
          executedAt: new Date(),
          result: result as Prisma.InputJsonValue,
          errorMessage,
        },
      });

      // Update recovery execution status
      const execution = await this.prisma.recoveryExecution.findFirst({
        where: { commandId },
      });

      if (execution) {
        await this.prisma.recoveryExecution.update({
          where: { id: execution.id },
          data: {
            status: success ? 'executed' : 'failed',
            completedAt: new Date(),
            result: result as Prisma.InputJsonValue,
            errorMessage,
          },
        });
      }
    }
  }

  async getExecution(executionId: string): Promise<any> {
    const execution = await this.prisma.recoveryExecution.findUnique({
      where: { id: executionId },
      include: {
        incident: true,
        approvals: true,
      },
    });

    if (!execution) {
      throw new NotFoundException(`Recovery execution ${executionId} not found`);
    }

    return execution;
  }

  async getExecutionsForIncident(incidentId: string): Promise<any[]> {
    return this.prisma.recoveryExecution.findMany({
      where: { incidentId },
      include: {
        approvals: true,
      },
      orderBy: { executedAt: 'desc' },
    });
  }

  async getExecutionsForApplication(
    applicationId: string,
    page: number = 1,
    limit: number = 20,
  ): Promise<{ executions: any[]; total: number }> {
    const [executions, total] = await this.prisma.$transaction([
      this.prisma.recoveryExecution.findMany({
        where: {
          incident: { applicationId },
        },
        include: {
          incident: true,
          approvals: true,
        },
        orderBy: { executedAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.recoveryExecution.count({
        where: {
          incident: { applicationId },
        },
      }),
    ]);

    return { executions, total };
  }
}
