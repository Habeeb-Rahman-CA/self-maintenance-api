import {
  Injectable,
  Logger,
  OnModuleInit,
} from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';

@Injectable()
export class MaintenanceScheduler implements OnModuleInit {
  private readonly logger = new Logger(MaintenanceScheduler.name);

  constructor(
    @InjectQueue('recovery') private readonly recoveryQueue: Queue,
  ) {}

  async onModuleInit() {
    this.logger.log('Maintenance scheduler initialized');
    // Schedule periodic health check jobs
    setInterval(() => this.scheduleHealthCheck(), 60000);
  }

  private async scheduleHealthCheck() {
    this.logger.log('Scheduling periodic health check job');
    await this.recoveryQueue.add(
      'health_check',
      { type: 'health_check', timestamp: new Date().toISOString() },
      {
        attempts: 3,
        backoff: { type: 'exponential', delay: 1000 },
        timeout: 30000,
      },
    );
  }

  async queueRecoveryAction(
    action: string,
    parameters: Record<string, unknown>,
    options?: { delay?: number; attempts?: number },
  ) {
    this.logger.log(
      `Queueing recovery action: ${action} with parameters: ${JSON.stringify(parameters)}`,
    );
    return this.recoveryQueue.add(action, parameters, {
      attempts: options?.attempts ?? 3,
      backoff: { type: 'exponential', delay: 2000 },
      timeout: 300000,
      delay: options?.delay,
    });
  }
}
