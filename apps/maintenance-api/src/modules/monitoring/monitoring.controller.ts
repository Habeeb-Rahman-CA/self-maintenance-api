import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  Param,
  HttpCode,
  HttpStatus,
  BadRequestException,
} from '@nestjs/common';
import { MonitoringService } from './monitoring.service';
import { MetricDataPoint } from '@bilet/monitoring';

@Controller('monitoring')
export class MonitoringController {
  constructor(private readonly monitoringService: MonitoringService) {}

  @Post('metrics')
  @HttpCode(HttpStatus.OK)
  async recordMetrics(
    @Body()
    body: {
      applicationId: string;
      instanceId?: string;
      dataPoints: MetricDataPoint[];
    },
  ) {
    if (!body.applicationId) {
      throw new BadRequestException('applicationId is required');
    }

    await this.monitoringService.recordMetrics(
      body.applicationId,
      body.instanceId,
      body.dataPoints,
    );

    return { status: 'recorded', count: body.dataPoints.length };
  }

  @Post('evaluate')
  @HttpCode(HttpStatus.OK)
  async evaluateHealth(
    @Body()
    body: {
      applicationId: string;
      instanceId?: string;
      windowSeconds?: number;
    },
  ) {
    if (!body.applicationId) {
      throw new BadRequestException('applicationId is required');
    }

    return this.monitoringService.evaluateHealth(
      body.applicationId,
      body.instanceId,
      body.windowSeconds,
    );
  }

  @Get('health/:applicationId')
  async getHealthStatus(
    @Param('applicationId') applicationId: string,
    @Query('instanceId') instanceId?: string,
  ) {
    return this.monitoringService.getHealthStatus(applicationId, instanceId);
  }

  @Get('metrics/:applicationId/:metricName')
  async getMetricsHistory(
    @Param('applicationId') applicationId: string,
    @Param('metricName') metricName: string,
    @Query('instanceId') instanceId?: string,
    @Query('hours') hours?: string,
  ) {
    return this.monitoringService.getMetricsHistory(
      applicationId,
      metricName,
      instanceId,
      hours ? parseInt(hours, 10) : 24,
    );
  }

  @Get('rules')
  async getRules() {
    return this.monitoringService.getRules();
  }

  @Post('rules/:ruleId')
  async updateRule(
    @Param('ruleId') ruleId: string,
    @Body() updates: any,
  ) {
    return this.monitoringService.updateRule(ruleId, updates);
  }

  @Get('alerts/active')
  async getActiveAlerts() {
    return this.monitoringService.getActiveAlerts();
  }
}
