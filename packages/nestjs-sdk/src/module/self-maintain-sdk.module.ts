import {
  DynamicModule,
  Module,
  Provider,
  Type,
} from '@nestjs/common';
import { SelfMaintainSdkConfig } from './self-maintain-sdk.config';
import { ApplicationIdentityService } from '../identity/application-identity.service';
import { TelemetryBuffer } from '../transport/telemetry-buffer';
import { TelemetryExporter } from '../transport/telemetry-exporter.service';
import { HttpMonitoringInterceptor } from '../interceptor/http-monitoring.interceptor';
import { ExceptionMonitoringFilter } from '../filter/exception-monitoring.filter';
import { SdkOptions, SdkOptionsFactory } from '../types/sdk-options';
import { DEFAULT_SENSITIVE_CONFIG } from '../types/sdk-options';

@Module({
  providers: [],
  exports: [],
})
export class SelfMaintainSdkModule {
  static forRoot(options: SdkOptions): DynamicModule {
    return {
      module: SelfMaintainSdkModule,
      providers: [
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
        TelemetryBuffer,
        TelemetryExporter,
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
        TelemetryBuffer,
        TelemetryExporter,
      ],
    };
  }
}
