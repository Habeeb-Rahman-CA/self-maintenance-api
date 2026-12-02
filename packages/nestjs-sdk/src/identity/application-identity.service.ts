import { Injectable, Logger } from '@nestjs/common';
import { TelemetryExporter } from '../transport/telemetry-exporter.service';
import { SelfMaintainSdkConfig } from '../module/self-maintain-sdk.config';

@Injectable()
export class ApplicationIdentityService {
  private readonly logger = new Logger(ApplicationIdentityService.name);

  constructor(
    private readonly config: SelfMaintainSdkConfig,
    private readonly exporter: TelemetryExporter,
  ) {}

  getApplicationId(): string {
    return this.config.applicationId;
  }

  getApplicationName(): string {
    return this.config.applicationName;
  }

  getEnvironment(): string {
    return this.config.environment;
  }

  getVersion(): string {
    return this.config.version;
  }

  getInstanceId(): string {
    return this.config.instanceId;
  }

  getIdentity(): Record<string, string> {
    return {
      applicationId: this.config.applicationId,
      applicationName: this.config.applicationName,
      environment: this.config.environment,
      version: this.config.version,
      instanceId: this.config.instanceId,
    };
  }

  async start(): Promise<void> {
    this.exporter.start();
    this.logger.log(
      `SDK initialized for application "${this.config.applicationName}" (${this.config.applicationId}) in "${this.config.environment}"`,
    );
  }
}
