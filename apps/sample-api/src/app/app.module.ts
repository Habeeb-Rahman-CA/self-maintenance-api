import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { SelfMaintainSdkModule } from '@bilet/nestjs-sdk';
import { AppController } from './app.controller';
import { AppService } from './app.service';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env'],
    }),
    SelfMaintainSdkModule.forRoot({
      applicationId: process.env.APP_ID ?? 'sample-api',
      applicationName: process.env.APP_NAME ?? 'Sample API',
      environment: process.env.APP_ENV ?? 'development',
      version: process.env.APP_VERSION ?? '1.0.0',
      instanceId: process.env.INSTANCE_ID ?? 'instance-01',
      endpoint: process.env.SDK_ENDPOINT ?? 'http://localhost:3000',
      batchIntervalMs: 5000,
      maxBatchSize: 20,
      maxBufferSize: 500,
    }),
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
