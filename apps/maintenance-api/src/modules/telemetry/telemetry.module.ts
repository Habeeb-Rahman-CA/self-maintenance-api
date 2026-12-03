import { Module } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { TelemetryController } from './telemetry.controller';
import { TelemetryIngestionService } from './telemetry.service';

@Module({
  controllers: [TelemetryController],
  providers: [TelemetryIngestionService, PrismaService],
  exports: [TelemetryIngestionService],
})
export class TelemetryModule {}
