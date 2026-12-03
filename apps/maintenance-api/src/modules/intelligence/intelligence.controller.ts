import {
  Controller,
  Get,
  Post,
  Param,
  HttpCode,
  HttpStatus,
  Query,
  BadRequestException,
} from '@nestjs/common';
import { IntelligenceService } from './intelligence.service';

@Controller('intelligence')
export class IntelligenceController {
  constructor(private readonly intelligenceService: IntelligenceService) {}

  @Post('diagnose/:incidentId')
  @HttpCode(HttpStatus.OK)
  async diagnose(@Param('incidentId') incidentId: string) {
    return this.intelligenceService.diagnoseIncident(incidentId);
  }

  @Get('diagnosis/:incidentId')
  async getDiagnosis(@Param('incidentId') incidentId: string) {
    return this.intelligenceService.getDiagnosis(incidentId);
  }

  @Get('usage')
  async getUsageStats(
    @Query('applicationId') applicationId: string,
    @Query('days') days?: string,
  ) {
    if (!applicationId) {
      throw new BadRequestException('applicationId is required');
    }
    return this.intelligenceService.getUsageStats(
      applicationId,
      days ? parseInt(days, 10) : 30,
    );
  }

  @Post('cache/clear')
  async clearCache(@Query('applicationId') applicationId: string) {
    if (!applicationId) {
      throw new BadRequestException('applicationId is required');
    }
    return this.intelligenceService.clearCache(applicationId);
  }
}
