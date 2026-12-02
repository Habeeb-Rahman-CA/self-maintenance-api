import { Injectable } from '@nestjs/common';
import { SdkOptions } from '../types/sdk-options';
import { randomUUID } from 'node:crypto';

@Injectable()
export class SelfMaintainSdkConfig {
  readonly applicationId: string;
  readonly applicationName: string;
  readonly environment: string;
  readonly version: string;
  readonly instanceId: string;
  readonly endpoint: string;
  readonly batchIntervalMs: number;
  readonly maxBatchSize: number;
  readonly maxBufferSize: number;
  readonly retryAttempts: number;
  readonly retryDelayMs: number;
  readonly disabled: boolean;

  constructor(options: SdkOptions) {
    this.applicationId = options.applicationId;
    this.applicationName = options.applicationName;
    this.environment = options.environment;
    this.version = options.version;
    this.instanceId = options.instanceId ?? `instance-${randomUUID()}`;
    this.endpoint = options.endpoint;
    this.batchIntervalMs = options.batchIntervalMs ?? 10000;
    this.maxBatchSize = options.maxBatchSize ?? 50;
    this.maxBufferSize = options.maxBufferSize ?? 1000;
    this.retryAttempts = options.retryAttempts ?? 3;
    this.retryDelayMs = options.retryDelayMs ?? 1000;
    this.disabled = options.disabled ?? false;
  }
}
