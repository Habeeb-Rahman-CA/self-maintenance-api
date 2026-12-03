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
import { RecoveryExecutionService } from './recovery-execution.service';
import { recoveryActionRegistry } from '@bilet/recovery-engine';

@Controller('recovery')
export class RecoveryController {
  constructor(private readonly recoveryService: RecoveryExecutionService) {}

  @Post('execute')
  @HttpCode(HttpStatus.OK)
  async executeRecovery(
    @Body()
    body: {
      incidentId: string;
      applicationId: string;
      instanceId?: string;
      actionId: string;
      parameters: Record<string, unknown>;
      triggeredBy: string;
    },
  ) {
    return this.recoveryService.createRecoveryExecution(
      body.incidentId,
      body.applicationId,
      body.instanceId,
      body.actionId,
      body.parameters,
      body.triggeredBy,
    );
  }

  @Post(':executionId/approve')
  @HttpCode(HttpStatus.OK)
  async approveExecution(
    @Param('executionId') executionId: string,
    @Body('approverId') approverId: string,
    @Body('comment') comment?: string,
  ) {
    if (!approverId) {
      throw new BadRequestException('approverId is required');
    }
    await this.recoveryService.approveExecution(executionId, approverId, comment);
    return { status: 'approved' };
  }

  @Post(':executionId/reject')
  @HttpCode(HttpStatus.OK)
  async rejectExecution(
    @Param('executionId') executionId: string,
    @Body('approverId') approverId: string,
    @Body('comment') comment?: string,
  ) {
    if (!approverId) {
      throw new BadRequestException('approverId is required');
    }
    await this.recoveryService.rejectExecution(executionId, approverId, comment);
    return { status: 'rejected' };
  }

  @Get(':executionId')
  async getExecution(@Param('executionId') executionId: string) {
    return this.recoveryService.getExecution(executionId);
  }

  @Get('incident/:incidentId')
  async getExecutionsForIncident(@Param('incidentId') incidentId: string) {
    return this.recoveryService.getExecutionsForIncident(incidentId);
  }

  @Get('application/:applicationId')
  async getExecutionsForApplication(
    @Param('applicationId') applicationId: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.recoveryService.getExecutionsForApplication(
      applicationId,
      page ? parseInt(page, 10) : 1,
      limit ? parseInt(limit, 10) : 20,
    );
  }

  @Get('actions')
  async getAvailableActions() {
    return recoveryActionRegistry.getAllActions().map((a) => ({
      id: a.id,
      name: a.name,
      description: a.description,
      riskLevel: a.riskLevel,
      requiresApproval: a.requiresApproval,
      timeoutSeconds: a.timeoutSeconds,
      isActive: a.isActive,
    }));
  }

  @Get('commands/pending')
  async getPendingCommands(
    @Query('applicationId') applicationId: string,
    @Query('instanceId') instanceId?: string,
  ) {
    if (!applicationId) {
      throw new BadRequestException('applicationId is required');
    }
    return this.recoveryService.getPendingCommands(applicationId, instanceId);
  }

  @Post('commands/:commandId/retrieve')
  @HttpCode(HttpStatus.OK)
  async markCommandRetrieved(@Param('commandId') commandId: string) {
    await this.recoveryService.markCommandRetrieved(commandId);
    return { status: 'retrieved' };
  }

  @Post('commands/:commandId/execute')
  @HttpCode(HttpStatus.OK)
  async markCommandExecuted(
    @Param('commandId') commandId: string,
    @Body()
    body: {
      result: Record<string, unknown>;
      success: boolean;
      errorMessage?: string;
    },
  ) {
    await this.recoveryService.markCommandExecuted(
      commandId,
      body.result,
      body.success,
      body.errorMessage,
    );
    return { status: body.success ? 'completed' : 'failed' };
  }
}
