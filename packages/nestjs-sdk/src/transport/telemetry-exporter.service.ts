import {
  Injectable,
  Logger,
  OnModuleDestroy,
} from '@nestjs/common';
import * as http from 'node:http';
import * as https from 'node:https';
import { TelemetryBuffer } from './telemetry-buffer';
import { SelfMaintainSdkConfig } from '../module/self-maintain-sdk.config';
import { TelemetryEvent, TelemetryPayload } from '../types/sdk-options';

@Injectable()
export class TelemetryExporter implements OnModuleDestroy {
  private readonly logger = new Logger(TelemetryExporter.name);
  private flushTimer: NodeJS.Timeout | null = null;
  private flushing = false;

  constructor(
    private readonly config: SelfMaintainSdkConfig,
    private readonly buffer: TelemetryBuffer,
  ) {}

  start(): void {
    if (this.config.disabled) {
      return;
    }
    this.buffer.setFlushCallback(() => this.flush());
    this.flushTimer = setInterval(() => this.flush(), this.config.batchIntervalMs);
    this.flushTimer.unref?.();
  }

  async flush(): Promise<void> {
    if (this.flushing || this.config.disabled) {
      return;
    }
    this.flushing = true;
    try {
      const events = this.buffer.drain(this.config.maxBatchSize);
      if (events.length > 0) {
        await this.exportBatch(events.map((e) => ({
          eventType: e.eventType as TelemetryEvent['eventType'],
          timestamp: e.timestamp,
          data: e.data,
        })));
      }
    } finally {
      this.flushing = false;
    }
  }

  private async exportBatch(events: TelemetryEvent[]): Promise<void> {
    const payload: TelemetryPayload = { events };
    let lastError: Error | null = null;

    for (let attempt = 0; attempt < this.config.retryAttempts; attempt++) {
      try {
        await this.sendHttpRequest(payload);
        return;
      } catch (err) {
        lastError = err as Error;
        if (attempt < this.config.retryAttempts - 1) {
          await this.sleep(this.config.retryDelayMs * (attempt + 1));
        }
      }
    }

    this.logger.error(
      `Failed to export telemetry batch after ${this.config.retryAttempts} attempts: ${lastError?.message}`,
    );
  }

  private sendHttpRequest(payload: TelemetryPayload): Promise<void> {
    return new Promise((resolve, reject) => {
      const url = new URL(`${this.config.endpoint}/api/v1/telemetry`);
      const isHttps = url.protocol === 'https:';
      const httpModule = isHttps ? https : http;

      const postData = JSON.stringify(payload);
      const options: http.RequestOptions = {
        hostname: url.hostname,
        port: url.port || (isHttps ? 443 : 80),
        path: url.pathname,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(postData),
          'X-Application-Id': this.config.applicationId,
          'X-Application-Name': this.config.applicationName,
          'X-Instance-Id': this.config.instanceId,
        },
      };

      const req = httpModule.request(options, (res: http.IncomingMessage) => {
        let data = '';
        res.on('data', (chunk: string | Buffer) => {
          data += chunk;
        });
        res.on('end', () => {
          if (res.statusCode! >= 200 && res.statusCode! < 300) {
            resolve();
          } else {
            reject(new Error(`HTTP ${res.statusCode}: ${data}`));
          }
        });
      });

      req.on('error', (err: Error) => {
        reject(err);
      });

      req.setTimeout(10000, () => {
        req.destroy(new Error('Request timeout'));
      });

      req.write(postData);
      req.end();
    });
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  async onModuleDestroy() {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
      this.flushTimer = null;
    }
    await this.flush();
  }
}
