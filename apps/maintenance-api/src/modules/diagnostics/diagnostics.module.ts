import { Module } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { DiagnosticsController } from './diagnostics.controller';
import { DiagnosticsService } from './diagnostics.service';

@Module({
  controllers: [DiagnosticsController],
  providers: [DiagnosticsService, PrismaService],
  exports: [DiagnosticsService],
})
export class DiagnosticsModule {}
