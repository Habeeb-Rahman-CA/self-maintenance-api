import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  Logger,
  HttpException,
} from '@nestjs/common';
import { TelemetryBuffer } from '../transport/telemetry-buffer';
import { SelfMaintainSdkConfig } from '../module/self-maintain-sdk.config';

const reportedErrors = new Set<string>();
const ERROR_KEY_TTL_MS = 60000;

function makeErrorKey(error: Error): string {
  return `${error.message}|${error.stack?.substring(0, 200) ?? ''}`;
}

function isRecentlyReported(error: Error): boolean {
  const key = makeErrorKey(error);
  if (reportedErrors.has(key)) {
    return true;
  }
  reportedErrors.add(key);
  setTimeout(() => reportedErrors.delete(key), ERROR_KEY_TTL_MS);
  return false;
}

@Catch()
export class ExceptionMonitoringFilter implements ExceptionFilter {
  private readonly logger = new Logger(ExceptionMonitoringFilter.name);

  constructor(
    private readonly config: SelfMaintainSdkConfig,
    private readonly buffer: TelemetryBuffer,
  ) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const error = exception as Error;

    if (isRecentlyReported(error)) {
      return;
    }

    const ctx = host.switchToHttp();
    const request = ctx.getRequest();
    const response = ctx.getResponse();

    const statusCode =
      exception instanceof HttpException
        ? exception.getStatus()
        : 500;

    const eventType =
      statusCode >= 500 ? 'exception' : 'http_error';

    const event = {
      eventType,
      timestamp: new Date().toISOString(),
      data: {
        applicationId: this.config.applicationId,
        instanceId: this.config.instanceId,
        method: request?.method ?? 'unknown',
        url: request?.originalUrl ?? request?.url ?? 'unknown',
        statusCode,
        errorName: error.name ?? 'Error',
        errorMessage: error.message ?? 'Unknown error',
        errorStack: error.stack,
      },
    };

    this.buffer.push({
      eventType: event.eventType,
      timestamp: event.timestamp,
      data: event.data,
      enqueuedAt: Date.now(),
    });

    this.logger.error(
      `Exception captured: ${error.message}`,
      error.stack,
    );
  }
}
