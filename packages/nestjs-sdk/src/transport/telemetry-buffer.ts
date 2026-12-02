import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';

export interface StoredEvent {
  eventType: string;
  timestamp: string;
  data: Record<string, unknown>;
  enqueuedAt: number;
}

@Injectable()
export class TelemetryBuffer implements OnModuleDestroy {
  private readonly buffer: StoredEvent[] = [];
  private readonly maxSize: number;
  private readonly logger = new Logger(TelemetryBuffer.name);
  private flushCallback: (() => void) | null = null;
  private flushTimer: NodeJS.Timeout | null = null;

  constructor(maxSize: number, flushIntervalMs: number) {
    this.maxSize = maxSize;
    if (flushIntervalMs > 0) {
      this.flushTimer = setInterval(() => {
        this.flushCallback?.();
      }, flushIntervalMs);
      this.flushTimer.unref?.();
    }
  }

  push(event: StoredEvent): boolean {
    if (this.buffer.length >= this.maxSize) {
      this.logger.warn(
        `Telemetry buffer full (${this.maxSize}), dropping event`,
      );
      return false;
    }
    this.buffer.push(event);
    return true;
  }

  drain(batchSize: number): StoredEvent[] {
    const count = Math.min(batchSize, this.buffer.length);
    return this.buffer.splice(0, count);
  }

  size(): number {
    return this.buffer.length;
  }

  setFlushCallback(callback: () => void): void {
    this.flushCallback = callback;
  }

  async onModuleDestroy() {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
      this.flushTimer = null;
    }
  }
}
