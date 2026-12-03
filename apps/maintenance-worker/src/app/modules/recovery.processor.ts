import {
  Process,
  Processor,
} from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { Logger } from '@nestjs/common';

@Processor('recovery')
export class RecoveryProcessor {
  private readonly logger = new Logger(RecoveryProcessor.name);

  @Process('retry_failed_job')
  async retryFailedJob(job: Job) {
    this.logger.log(
      `Processing retry_failed_job: ${job.id} with data: ${JSON.stringify(job.data)}`,
    );
    // Simulate work
    await new Promise((resolve) => setTimeout(resolve, 1000));
    return { status: 'completed', jobId: job.id, action: 'retry_failed_job' };
  }

  @Process('reconnect_redis')
  async reconnectRedis(job: Job) {
    this.logger.log(
      `Processing reconnect_redis: ${job.id} with data: ${JSON.stringify(job.data)}`,
    );
    await new Promise((resolve) => setTimeout(resolve, 1000));
    return { status: 'completed', jobId: job.id, action: 'reconnect_redis' };
  }

  @Process('restart_worker')
  async restartWorker(job: Job) {
    this.logger.log(
      `Processing restart_worker: ${job.id} with data: ${JSON.stringify(job.data)}`,
    );
    await new Promise((resolve) => setTimeout(resolve, 2000));
    return { status: 'completed', jobId: job.id, action: 'restart_worker' };
  }

  @Process('activate_circuit_breaker')
  async activateCircuitBreaker(job: Job) {
    this.logger.log(
      `Processing activate_circuit_breaker: ${job.id} with data: ${JSON.stringify(job.data)}`,
    );
    await new Promise((resolve) => setTimeout(resolve, 500));
    return { status: 'completed', jobId: job.id, action: 'activate_circuit_breaker' };
  }

  @Process('scale_worker_replicas')
  async scaleWorkerReplicas(job: Job) {
    this.logger.log(
      `Processing scale_worker_replicas: ${job.id} with data: ${JSON.stringify(job.data)}`,
    );
    await new Promise((resolve) => setTimeout(resolve, 3000));
    return { status: 'completed', jobId: job.id, action: 'scale_worker_replicas' };
  }
}
