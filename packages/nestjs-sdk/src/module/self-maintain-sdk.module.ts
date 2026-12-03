import {
  DynamicModule,
  Module,
  Provider,
  Type,
} from '@nestjs/common';
import { SelfMaintainSdkConfig } from './self-maintain-sdk.config';
import { ApplicationIdentityService } from '../identity/application-identity.service';
import { TraceContextService } from '../trace/trace-context.service';
import { TelemetryBuffer } from '../transport/telemetry-buffer';
import { TelemetryExporter } from '../transport/telemetry-exporter.service';
import { HttpMonitoringInterceptor } from '../interceptor/http-monitoring.interceptor';
import { ExceptionMonitoringFilter } from '../filter/exception-monitoring.filter';
import { LocalActionExecutor } from '../recovery/local-action-executor';
import { SdkOptions, SdkOptionsFactory } from '../types/sdk-options';
import { DEFAULT_SENSITIVE_CONFIG } from '../types/sdk-options';

@Module({
  providers: [],
  exports: [],
})
export class SelfMaintainSdkModule {
  static forRoot(options: SdkOptions): DynamicModule {
    const providers: Provider[] = [
      {
        provide: SelfMaintainSdkConfig,
        useValue: new SelfMaintainSdkConfig(options),
      },
      {
        provide: TelemetryBuffer,
        useFactory: (config: SelfMaintainSdkConfig) =>
          new TelemetryBuffer(
            config.maxBufferSize,
            config.batchIntervalMs,
          ),
        inject: [SelfMaintainSdkConfig],
      },
      TelemetryExporter,
      ApplicationIdentityService,
      TraceContextService,
      HttpMonitoringInterceptor,
      ExceptionMonitoringFilter,
      {
        provide: 'SENSITIVE_CONFIG',
        useValue: DEFAULT_SENSITIVE_CONFIG,
      },
    ];

    // Add LocalActionExecutor if recovery is enabled
    if (options.recovery?.enabled && options.recovery.engineEndpoint) {
      providers.push(
        {
          provide: LocalActionExecutor,
          useFactory: (config: SelfMaintainSdkConfig) => {
            const actions = new Map<string, any>();
            // Default actions will be registered by the consumer
            return new LocalActionExecutor({
              engineEndpoint: (config as any).recovery?.engineEndpoint ?? options.endpoint,
              applicationId: config.applicationId,
              instanceId: config.instanceId ?? 'default',
              apiKey: (config as any).recovery?.apiKey ?? '',
              pollIntervalMs: (config as any).recovery?.pollIntervalMs,
              commandTimeoutMs: (config as any).recovery?.commandTimeoutMs,
              registeredActions: actions,
            }, actions);
          },
          inject: [SelfMaintainSdkConfig],
        },
      );
    }

    return {
      module: SelfMaintainSdkModule,
      providers,
      exports: [
        SelfMaintainSdkConfig,
        ApplicationIdentityService,
        TraceContextService,
        TelemetryBuffer,
        TelemetryExporter,
        ...(options.recovery?.enabled ? [LocalActionExecutor] : []),
      ],
    };
  }

  static forRootAsync(options: {
    useFactory?: (
      ...args: any[]
    ) => SdkOptions | Promise<SdkOptions>;
    inject?: any[];
    useClass?: Type<SdkOptionsFactory>;
    useExisting?: Type<SdkOptionsFactory>;
    extraProviders?: Provider[];
  }): DynamicModule {
    const providers: Provider[] = [];

    if (options.useFactory) {
      providers.push({
        provide: SelfMaintainSdkConfig,
        useFactory: async (...args: any[]) => {
          const factory = options.useFactory!;
          const sdkOptions = await factory(...args);
          return new SelfMaintainSdkConfig(sdkOptions);
        },
        inject: options.inject ?? [],
      });
    }

    if (options.useClass) {
      providers.push({
        provide: SelfMaintainSdkConfig,
        useFactory: async (factory: SdkOptionsFactory) => {
          const sdkOptions = await factory.createSdkOptions();
          return new SelfMaintainSdkConfig(sdkOptions);
        },
        inject: [options.useClass],
      });
      providers.push(options.useClass);
    }

    if (options.useExisting) {
      providers.push({
        provide: SelfMaintainSdkConfig,
        useFactory: async (factory: SdkOptionsFactory) => {
          const sdkOptions = await factory.createSdkOptions();
          return new SelfMaintainSdkConfig(sdkOptions);
        },
        inject: [options.useExisting],
      });
    }

    if (options.extraProviders) {
      providers.push(...options.extraProviders);
    }

    return {
      module: SelfMaintainSdkModule,
      providers: [
        ...providers,
        {
          provide: TelemetryBuffer,
          useFactory: (config: SelfMaintainSdkConfig) =>
            new TelemetryBuffer(
              config.maxBufferSize,
              config.batchIntervalMs,
            ),
          inject: [SelfMaintainSdkConfig],
        },
        TelemetryExporter,
        ApplicationIdentityService,
        TraceContextService,
        HttpMonitoringInterceptor,
        ExceptionMonitoringFilter,
        {
          provide: 'SENSITIVE_CONFIG',
          useValue: DEFAULT_SENSITIVE_CONFIG,
        },
      ],
      exports: [
        SelfMaintainSdkConfig,
        ApplicationIdentityService,
        TraceContextService,
        TelemetryBuffer,
        TelemetryExporter,
      ],
    };
  }
}
