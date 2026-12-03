import {
  Controller,
  Post,
  Body,
  Headers,
  HttpCode,
  HttpStatus,
  BadRequestException,
  UnauthorizedException,
} from '@nestjs/common';
import { TelemetryIngestionService } from './telemetry.service';
import { TelemetryBatchInput } from './telemetry.types';

@Controller('telemetry')
export class TelemetryController {
  constructor(private readonly ingestionService: TelemetryIngestionService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  async ingest(
    @Headers('x-application-id') applicationId: string,
    @Headers('x-instance-id') instanceId: string,
    @Body() batch: TelemetryBatchInput,
  ) {
    if (!applicationId) {
      throw new UnauthorizedException('Missing x-application-id header');
    }

    if (!instanceId) {
      throw new UnauthorizedException('Missing x-instance-id header');
    }

    if (!batch || !batch.events || !Array.isArray(batch.events)) {
      throw new BadRequestException('Invalid telemetry batch');
    }

    const normalizedBatch: TelemetryBatchInput = {
      version: batch.version ?? 'v1',
      applicationId,
      instanceId,
      events: batch.events,
    };

    return this.ingestionService.ingestBatch(applicationId, instanceId, normalizedBatch);
  }
}
