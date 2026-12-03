import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  Query,
  HttpCode,
  HttpStatus,
  BadRequestException,
} from '@nestjs/common';
import { ApprovalService } from './approvals.service';

@Controller('approvals')
export class ApprovalsController {
  constructor(private readonly approvalService: ApprovalService) {}

  @Post('request')
  @HttpCode(HttpStatus.CREATED)
  async createApprovalRequest(
    @Body()
    body: {
      executionId: string;
      incidentId: string;
      applicationId: string;
      action: string;
      parameters: Record<string, unknown>;
      riskLevel: 'low' | 'medium' | 'high';
      requestedBy: string;
    },
  ) {
    return this.approvalService.createApprovalRequest(
      body.executionId,
      body.incidentId,
      body.applicationId,
      body.action,
      body.parameters,
      body.riskLevel,
      body.requestedBy,
    );
  }

  @Post(':executionId/approve')
  @HttpCode(HttpStatus.OK)
  async approve(
    @Param('executionId') executionId: string,
    @Body('approverId') approverId: string,
    @Body('comment') comment?: string,
  ) {
    if (!approverId) {
      throw new BadRequestException('approverId is required');
    }
    return this.approvalService.approve(executionId, approverId, comment);
  }

  @Post(':executionId/reject')
  @HttpCode(HttpStatus.OK)
  async reject(
    @Param('executionId') executionId: string,
    @Body('approverId') approverId: string,
    @Body('comment') comment?: string,
  ) {
    if (!approverId) {
      throw new BadRequestException('approverId is required');
    }
    return this.approvalService.reject(executionId, approverId, comment);
  }

  @Get(':executionId')
  async getApprovalRequest(@Param('executionId') executionId: string) {
    return this.approvalService.getApprovalRequest(executionId);
  }

  @Get('pending')
  async getPendingApprovals(@Query('applicationId') applicationId?: string) {
    return this.approvalService.getPendingApprovals(applicationId);
  }
}
