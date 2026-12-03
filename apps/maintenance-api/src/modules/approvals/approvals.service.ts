import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import {
  ApprovalDecision,
  ApprovalRequest,
} from '@bilet/recovery-engine';

@Injectable()
export class ApprovalService {
  private readonly logger = new Logger(ApprovalService.name);

  constructor(private readonly prisma: PrismaService) {}

  async createApprovalRequest(
    executionId: string,
    incidentId: string,
    applicationId: string,
    action: string,
    parameters: Record<string, unknown>,
    riskLevel: 'low' | 'medium' | 'high',
    requestedBy: string,
  ): Promise<ApprovalRequest> {
    const execution = await this.prisma.recoveryExecution.findUnique({
      where: { id: executionId },
      include: { incident: true },
    });

    if (!execution) {
      throw new NotFoundException(`Recovery execution ${executionId} not found`);
    }

    // Check if an approval request already exists
    const existing = await this.prisma.approval.findFirst({
      where: { recoveryExecutionId: executionId },
    });

    if (existing) {
      throw new BadRequestException(
        `Approval request already exists for execution ${executionId}`,
      );
    }

    // Create approval with pending status
    await this.prisma.approval.create({
      data: {
        recoveryExecutionId: executionId,
        approverId: '',
        decision: 'pending',
        comment: '',
      },
    });

    // Mark execution as pending
    await this.prisma.recoveryExecution.update({
      where: { id: executionId },
      data: { status: 'pending' },
    });

    return {
      executionId,
      incidentId,
      applicationId,
      action,
      parameters,
      riskLevel,
      requestedBy,
      requestedAt: new Date(),
    };
  }

  async approve(
    executionId: string,
    approverId: string,
    comment?: string,
  ): Promise<{ decision: ApprovalDecision; decidedAt: Date }> {
    const approval = await this.prisma.approval.findFirst({
      where: { recoveryExecutionId: executionId },
      include: { recoveryExecution: true },
    });

    if (!approval) {
      throw new NotFoundException(
        `No approval request found for execution ${executionId}`,
      );
    }

    if (approval.decision !== 'pending') {
      throw new BadRequestException(
        `Approval request already ${approval.decision}`,
      );
    }

    await this.prisma.$transaction([
      this.prisma.approval.update({
        where: { id: approval.id },
        data: {
          approverId,
          decision: 'approved',
          comment: comment ?? '',
        },
      }),
      this.prisma.recoveryExecution.update({
        where: { id: executionId },
        data: {
          status: 'approved',
          actorId: approverId,
        },
      }),
    ]);

    this.logger.log(
      `Recovery execution ${executionId} approved by ${approverId}`,
    );

    return { decision: 'approved', decidedAt: new Date() };
  }

  async reject(
    executionId: string,
    approverId: string,
    comment?: string,
  ): Promise<{ decision: ApprovalDecision; decidedAt: Date }> {
    const approval = await this.prisma.approval.findFirst({
      where: { recoveryExecutionId: executionId },
      include: { recoveryExecution: true },
    });

    if (!approval) {
      throw new NotFoundException(
        `No approval request found for execution ${executionId}`,
      );
    }

    if (approval.decision !== 'pending') {
      throw new BadRequestException(
        `Approval request already ${approval.decision}`,
      );
    }

    await this.prisma.$transaction([
      this.prisma.approval.update({
        where: { id: approval.id },
        data: {
          approverId,
          decision: 'rejected',
          comment: comment ?? '',
        },
      }),
      this.prisma.recoveryExecution.update({
        where: { id: executionId },
        data: {
          status: 'rejected',
          actorId: approverId,
        },
      }),
    ]);

    this.logger.log(
      `Recovery execution ${executionId} rejected by ${approverId}`,
    );

    return { decision: 'rejected', decidedAt: new Date() };
  }

  async getApprovalRequest(
    executionId: string,
  ): Promise<{
    executionId: string;
    incidentId: string;
    applicationId: string;
    action: string;
    parameters: Record<string, unknown>;
    riskLevel: string;
    requestedBy: string;
    requestedAt: Date;
    decision?: ApprovalDecision;
    decidedBy?: string;
    decidedAt?: Date;
    comment?: string;
  } | null> {
    const approval = await this.prisma.approval.findFirst({
      where: { recoveryExecutionId: executionId },
      include: {
        recoveryExecution: {
          include: { incident: true },
        },
      },
    });

    if (!approval) {
      return null;
    }

    const execution = approval.recoveryExecution;

    return {
      executionId,
      incidentId: execution.incidentId,
      applicationId: execution.incident.applicationId,
      action: execution.action,
      parameters: (execution.parameters as Record<string, unknown>) || {},
      riskLevel: 'medium',
      requestedBy: '',
      requestedAt: new Date(),
      decision: (approval.decision as ApprovalDecision) ?? undefined,
      decidedBy: approval.approverId || undefined,
      decidedAt: approval.createdAt,
      comment: approval.comment || undefined,
    };
  }

  async getPendingApprovals(
    applicationId?: string,
  ): Promise<Array<{
    executionId: string;
    incidentId: string;
    applicationId: string;
    action: string;
    riskLevel: string;
    requestedBy: string;
    requestedAt: Date;
  }>> {
    const where: any = {
      decision: 'pending',
    };

    if (applicationId) {
      where.recoveryExecution = {
        incident: { applicationId },
      };
    }

    const approvals = await this.prisma.approval.findMany({
      where,
      include: {
        recoveryExecution: {
          include: { incident: true },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    return approvals.map((a) => {
      const execution = a.recoveryExecution;

      return {
        executionId: execution.id,
        incidentId: execution.incidentId,
        applicationId: execution.incident.applicationId,
        action: execution.action,
        riskLevel: 'medium',
        requestedBy: '',
        requestedAt: new Date(),
      };
    });
  }
}
