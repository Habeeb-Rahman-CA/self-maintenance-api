import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ApplicationsModule } from '../modules/applications/applications.module';
import { TelemetryModule } from '../modules/telemetry/telemetry.module';
import { MonitoringModule } from '../modules/monitoring/monitoring.module';
import { IncidentsModule } from '../modules/incidents/incidents.module';
import { DiagnosticsModule } from '../modules/diagnostics/diagnostics.module';
import { IntelligenceModule } from '../modules/intelligence/intelligence.module';
import { ApprovalsModule } from '../modules/approvals/approvals.module';
import { RecoveryModule } from '../modules/recovery/recovery.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env'],
    }),
    ApplicationsModule,
    TelemetryModule,
    MonitoringModule,
    IncidentsModule,
    DiagnosticsModule,
    IntelligenceModule,
    ApprovalsModule,
    RecoveryModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
