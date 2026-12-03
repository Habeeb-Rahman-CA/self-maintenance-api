import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { BullMQModule } from '@nestjs/bullmq';
import { RecoveryProcessor } from './recovery.processor';
import { MaintenanceScheduler } from './maintenance.scheduler';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env'],
    }),
    BullMQModule.forRoot({
      connection: {
        host: process.env.REDIS_HOST ?? 'localhost',
        port: parseInt(process.env.REDIS_PORT ?? '6379', 10),
        password: process.env.REDIS_PASSWORD ?? undefined,
      },
    }),
    BullMQModule.registerQueue({
      name: 'recovery',
    }),
  ],
  providers: [RecoveryProcessor, MaintenanceScheduler],
})
export class WorkerModule {}
