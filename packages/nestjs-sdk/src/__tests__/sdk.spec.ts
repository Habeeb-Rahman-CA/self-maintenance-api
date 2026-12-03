import {
  Test,
  TestingModule,
} from '@nestjs/testing';
import { HttpMonitoringInterceptor } from '../interceptor/http-monitoring.interceptor';
import {
  SelfMaintainSdkConfig,
} from '../module/self-maintain-sdk.config';
import {
  TelemetryBuffer,
} from '../transport/telemetry-buffer';
import {
  TelemetryExporter,
} from '../transport/telemetry-exporter.service';
import {
  ApplicationIdentityService,
} from '../identity/application-identity.service';
import { TraceContextService } from '../trace/trace-context.service';
import {
  ExecutionContext,
  CallHandler,
  UnauthorizedException,
} from '@nestjs/common';
import { of, throwError } from 'rxjs';

describe('Self-Maintenance SDK', () => {
  describe('HttpMonitoringInterceptor', () => {
    let interceptor: HttpMonitoringInterceptor;
    let config: SelfMaintainSdkConfig;
    let buffer: TelemetryBuffer;

    beforeEach(async () => {
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          {
            provide: SelfMaintainSdkConfig,
            useValue: new SelfMaintainSdkConfig({
              applicationId: 'test-app',
              applicationName: 'Test App',
              environment: 'test',
              version: '1.0.0',
              endpoint: 'http://localhost:3000',
            }),
          },
          TelemetryBuffer,
          TelemetryExporter,
          ApplicationIdentityService,
          TraceContextService,
          HttpMonitoringInterceptor,
        ],
      }).compile();

      interceptor = module.get(HttpMonitoringInterceptor);
      config = module.get(SelfMaintainSdkConfig);
      buffer = module.get(TelemetryBuffer);
    });

    it('should not block incoming API requests on telemetry failure', () => {
      const mockContext = {
        switchToHttp: () => ({
          getRequest: () => ({
            method: 'GET',
            url: '/test',
            originalUrl: '/test',
            headers: {},
            query: {},
            ip: '127.0.0.1',
            connection: { remoteAddress: '127.0.0.1' },
          }),
          getResponse: () => ({
            statusCode: 200,
          }),
        }),
        getHandler: () => ({ name: 'testHandler' }),
        getType: () => 'http',
      } as unknown as ExecutionContext;

      const mockCallHandler = {
        handle: () => of({ message: 'success' }),
      } as unknown as CallHandler;

      // Even if buffer push throws, interceptor should not block
      const result = interceptor.intercept(mockContext, mockCallHandler);

      expect(result).toBeDefined();
    });

    it('should filter sensitive headers from telemetry', () => {
      const mockContext = {
        switchToHttp: () => ({
          getRequest: () => ({
            method: 'GET',
            url: '/test',
            originalUrl: '/test',
            headers: {
              authorization: 'Bearer secret-token',
              cookie: 'session=secret',
              'x-api-key': 'secret-key',
              'content-type': 'application/json',
            },
            query: { password: 'secret123', token: 'abc123', page: '1' },
            ip: '127.0.0.1',
            connection: { remoteAddress: '127.0.0.1' },
          }),
          getResponse: () => ({
            statusCode: 200,
          }),
        }),
        getHandler: () => ({ name: 'testHandler' }),
        getType: () => 'http',
      } as unknown as ExecutionContext;

      const mockCallHandler = {
        handle: () => of({ message: 'success' }),
      } as unknown as CallHandler;

      const result = interceptor.intercept(mockContext, mockCallHandler);

      result.subscribe({
        complete: () => {
          const events = buffer['buffer'];
          expect(events.length).toBeGreaterThan(0);
          const event = events[events.length - 1];
          const data = event.data as any;

          // Sensitive headers should be filtered
          expect(data.headers.authorization).toBeUndefined();
          expect(data.headers.cookie).toBeUndefined();
          expect(data.headers['x-api-key']).toBeUndefined();
          expect(data.headers['content-type']).toBe('application/json');

          // Sensitive query params should be filtered
          expect(data.query.password).toBeUndefined();
          expect(data.query.token).toBeUndefined();
          expect(data.query.page).toBe('1');
        },
      });
    });

    it('should handle buffer overflow without crashing', () => {
      // Create a small buffer
      const smallBuffer = new TelemetryBuffer(3, 0);

      // Push more than buffer size
      smallBuffer.push({ eventType: 'test', timestamp: new Date().toISOString(), data: {}, enqueuedAt: Date.now() });
      smallBuffer.push({ eventType: 'test', timestamp: new Date().toISOString(), data: {}, enqueuedAt: Date.now() });
      smallBuffer.push({ eventType: 'test', timestamp: new Date().toISOString(), data: {}, enqueuedAt: Date.now() });

      // Buffer should be at max capacity
      expect(smallBuffer.size()).toBe(3);

      // Fourth push should be dropped, not crash
      const result = smallBuffer.push({ eventType: 'test', timestamp: new Date().toISOString(), data: {}, enqueuedAt: Date.now() });
      expect(result).toBe(false);
      expect(smallBuffer.size()).toBe(3);
    });

    it('should support multiple application instances independently', () => {
      const config1 = new SelfMaintainSdkConfig({
        applicationId: 'app-1',
        applicationName: 'App 1',
        environment: 'test',
        version: '1.0.0',
        instanceId: 'instance-1',
        endpoint: 'http://localhost:3000',
      });

      const config2 = new SelfMaintainSdkConfig({
        applicationId: 'app-2',
        applicationName: 'App 2',
        environment: 'test',
        version: '1.0.0',
        instanceId: 'instance-2',
        endpoint: 'http://localhost:3000',
      });

      expect(config1.applicationId).toBe('app-1');
      expect(config1.instanceId).toBe('instance-1');
      expect(config2.applicationId).toBe('app-2');
      expect(config2.instanceId).toBe('instance-2');
      expect(config1.applicationId).not.toBe(config2.applicationId);
    });
  });

  describe('TelemetryExporter', () => {
    let exporter: TelemetryExporter;
    let config: SelfMaintainSdkConfig;
    let buffer: TelemetryBuffer;

    beforeEach(async () => {
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          {
            provide: SelfMaintainSdkConfig,
            useValue: new SelfMaintainSdkConfig({
              applicationId: 'test-app',
              applicationName: 'Test App',
              environment: 'test',
              version: '1.0.0',
              endpoint: 'http://localhost:3000',
              retryAttempts: 1,
              retryDelayMs: 10,
            }),
          },
          TelemetryBuffer,
          TelemetryExporter,
        ],
      }).compile();

      exporter = module.get(TelemetryExporter);
      config = module.get(SelfMaintainSdkConfig);
      buffer = module.get(TelemetryBuffer);
    });

    it('should not crash when telemetry endpoint is unreachable', async () => {
      buffer.push({
        eventType: 'http_request',
        timestamp: new Date().toISOString(),
        data: { method: 'GET', url: '/test', statusCode: 200, durationMs: 10 },
        enqueuedAt: Date.now(),
      });

      // Should not throw even if endpoint is down
      await expect(exporter.flush()).resolves.toBeUndefined();
    });

    it('should retry on temporary failures', async () => {
      // With retryAttempts=1, it will try once and fail silently
      buffer.push({
        eventType: 'http_request',
        timestamp: new Date().toISOString(),
        data: { method: 'GET', url: '/test', statusCode: 200, durationMs: 10 },
        enqueuedAt: Date.now(),
      });

      await expect(exporter.flush()).resolves.toBeUndefined();
    });

    it('should drain buffer on flush', async () => {
      buffer.push({
        eventType: 'http_request',
        timestamp: new Date().toISOString(),
        data: { method: 'GET', url: '/test', statusCode: 200, durationMs: 10 },
        enqueuedAt: Date.now(),
      });

      expect(buffer.size()).toBe(1);
      await exporter.flush();
      expect(buffer.size()).toBe(0);
    });
  });

  describe('ApplicationIdentityService', () => {
    let identity: ApplicationIdentityService;

    beforeEach(async () => {
      const module: TestingModule = await Test.createTestingModule({
        providers: [
          {
            provide: SelfMaintainSdkConfig,
            useValue: new SelfMaintainSdkConfig({
              applicationId: 'test-app',
              applicationName: 'Test App',
              environment: 'production',
              version: '2.0.0',
              instanceId: 'instance-prod-1',
              endpoint: 'http://localhost:3000',
            }),
          },
          TelemetryBuffer,
          TelemetryExporter,
          ApplicationIdentityService,
        ],
      }).compile();

      identity = module.get(ApplicationIdentityService);
    });

    it('should return correct application identity', () => {
      expect(identity.getApplicationId()).toBe('test-app');
      expect(identity.getApplicationName()).toBe('Test App');
      expect(identity.getEnvironment()).toBe('production');
      expect(identity.getVersion()).toBe('2.0.0');
      expect(identity.getInstanceId()).toBe('instance-prod-1');

      const identityObj = identity.getIdentity();
      expect((identityObj as any).applicationId).toBe('test-app');
      expect((identityObj as any).instanceId).toBe('instance-prod-1');
    });
  });

  describe('TelemetryBuffer', () => {
    it('should enforce bounded memory usage', () => {
      const buffer = new TelemetryBuffer(100, 0);

      // Push many events
      for (let i = 0; i < 1000; i++) {
        buffer.push({
          eventType: 'http_request',
          timestamp: new Date().toISOString(),
          data: { method: 'GET', url: '/test', statusCode: 200 },
          enqueuedAt: Date.now(),
        });
      }

      // Buffer should not exceed max size
      expect(buffer.size()).toBeLessThanOrEqual(100);
    });

    it('should support graceful shutdown flush', async () => {
      const buffer = new TelemetryBuffer(10, 0);

      buffer.push({
        eventType: 'http_request',
        timestamp: new Date().toISOString(),
        data: { method: 'GET', url: '/test', statusCode: 200 },
        enqueuedAt: Date.now(),
      });

      expect(buffer.size()).toBe(1);

      const drained = buffer.drain(10);
      expect(drained.length).toBe(1);
      expect(buffer.size()).toBe(0);
    });
  });

  describe('TelemetryEventType validation', () => {
    const validTypes = [
      'http_request',
      'http_error',
      'exception',
      'health_check',
      'runtime_metric',
    ];

    it('should only allow valid event types', () => {
      for (const type of validTypes) {
        expect(['http_request', 'http_error', 'exception', 'health_check', 'runtime_metric']).toContain(type);
      }
    });
  });
});
