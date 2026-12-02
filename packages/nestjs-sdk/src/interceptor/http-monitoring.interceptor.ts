import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import { TelemetryBuffer } from '../transport/telemetry-buffer';
import { SelfMaintainSdkConfig } from '../module/self-maintain-sdk.config';
import { ApplicationIdentityService } from '../identity/application-identity.service';
import { DEFAULT_SENSITIVE_CONFIG, SensitiveConfig } from '../types/sdk-options';

@Injectable()
export class HttpMonitoringInterceptor implements NestInterceptor {
  private readonly logger = new Logger(HttpMonitoringInterceptor.name);

  constructor(
    private readonly config: SelfMaintainSdkConfig,
    private readonly identity: ApplicationIdentityService,
    private readonly buffer: TelemetryBuffer,
    private readonly sensitiveConfig: SensitiveConfig = DEFAULT_SENSITIVE_CONFIG,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest();
    const startTime = Date.now();

    const sensitiveHeaders = new Set(
      this.sensitiveConfig.sensitiveHeaders.map((h) => h.toLowerCase()),
    );
    const sensitiveQueryParams = new Set(
      this.sensitiveConfig.sensitiveQueryParams.map((p) => p.toLowerCase()),
    );

    const safeHeaders: Record<string, string> = {};
    for (const [key, value] of Object.entries(request.headers ?? {})) {
      if (!sensitiveHeaders.has(key.toLowerCase())) {
        safeHeaders[key] = String(value);
      }
    }

    const safeQuery: Record<string, string> = {};
    for (const [key, value] of Object.entries(request.query ?? {})) {
      if (!sensitiveQueryParams.has(key.toLowerCase())) {
        safeQuery[key] = String(value);
      }
    }

    return next.handle().pipe(
      tap({
        complete: () => {
          const durationMs = Date.now() - startTime;
          const response = context.switchToHttp().getResponse();
          const statusCode = response.statusCode ?? 200;
          const eventType =
            statusCode >= 400 ? 'http_error' : 'http_request';

          const event = {
            eventType,
            timestamp: new Date().toISOString(),
            data: {
              applicationId: this.config.applicationId,
              instanceId: this.config.instanceId,
              method: request.method,
              url: request.originalUrl ?? request.url,
              route: context.getHandler?.()?.name ?? 'unknown',
              statusCode,
              durationMs,
              headers: safeHeaders,
              query: safeQuery,
              ip: request.ip ?? request.connection?.remoteAddress,
            },
          };

          this.buffer.push({
            eventType: event.eventType,
            timestamp: event.timestamp,
            data: event.data,
            enqueuedAt: Date.now(),
          });
        },
        error: (err: unknown) => {
          const durationMs = Date.now() - startTime;
          const error = err as Error;
          const event = {
            eventType: 'exception' as const,
            timestamp: new Date().toISOString(),
            data: {
              applicationId: this.config.applicationId,
              instanceId: this.config.instanceId,
              method: request.method,
              url: request.originalUrl ?? request.url,
              statusCode: 500,
              durationMs,
              errorMessage: error.message,
              errorStack: error.stack,
            },
          };

          this.buffer.push({
            eventType: event.eventType,
            timestamp: event.timestamp,
            data: event.data,
            enqueuedAt: Date.now(),
          });
        },
      }),
    );
  }
}
