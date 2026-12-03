import {
  Injectable,
  Logger,
  OnModuleDestroy,
} from '@nestjs/common';
import * as http from 'node:http';
import * as https from 'node:https';
import {
  MaintenanceCommandOutput,
  RecoveryContext,
  RecoveryResult,
  RecoveryActionHandler,
} from '@bilet/recovery-engine';

export interface LocalActionExecutorConfig {
  engineEndpoint: string;
  applicationId: string;
  instanceId: string;
  apiKey: string;
  pollIntervalMs?: number;
  commandTimeoutMs?: number;
  registeredActions?: Map<string, RecoveryActionHandler>;
}

export interface CommandResult {
  commandId: string;
  success: boolean;
  result?: Record<string, unknown>;
  errorMessage?: string;
}

@Injectable()
export class LocalActionExecutor implements OnModuleDestroy {
  private readonly logger = new Logger(LocalActionExecutor.name);
  private readonly config: LocalActionExecutorConfig;
  private pollTimer: NodeJS.Timeout | null = null;
  private isPolling = false;

  constructor(
    config: LocalActionExecutorConfig,
    private readonly actions: Map<string, RecoveryActionHandler>,
  ) {
    this.config = {
      pollIntervalMs: 10000,
      commandTimeoutMs: 30000,
      ...config,
    };
  }

  start(): void {
    if (this.pollTimer) {
      return;
    }
    this.logger.log(
      `Starting local action executor for ${this.config.applicationId}/${this.config.instanceId}`,
    );
    this.pollTimer = setInterval(() => this.pollForCommands(), this.config.pollIntervalMs);
    this.pollTimer.unref?.();
    // Do an initial poll
    this.pollForCommands();
  }

  async stop(): Promise<void> {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.stop();
  }

  private async pollForCommands(): Promise<void> {
    if (this.isPolling) {
      return;
    }
    this.isPolling = true;

    try {
      const commands = await this.getPendingCommands();

      for (const command of commands) {
        try {
          await this.executeCommand(command);
        } catch (err) {
          this.logger.error(
            `Error executing command ${command.commandId}: ${(err as Error).message}`,
          );
          await this.reportCommandResult(command.commandId, false, undefined, (err as Error).message);
        }
      }
    } catch (err) {
      this.logger.error(
        `Error polling for commands: ${(err as Error).message}`,
      );
    } finally {
      this.isPolling = false;
    }
  }

  private async getPendingCommands(): Promise<Array<MaintenanceCommandOutput>> {
    return new Promise((resolve, reject) => {
      const url = new URL(`${this.config.engineEndpoint}/api/recovery/commands/pending`);
      url.searchParams.append('applicationId', this.config.applicationId);
      if (this.config.instanceId) {
        url.searchParams.append('instanceId', this.config.instanceId);
      }

      const isHttps = url.protocol === 'https:';
      const httpModule = isHttps ? https : http;

      const options: http.RequestOptions = {
        hostname: url.hostname,
        port: url.port || (isHttps ? 443 : 80),
        path: url.pathname + url.search,
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${this.config.apiKey}`,
          'X-Application-Id': this.config.applicationId,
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
            try {
              const parsed = JSON.parse(data);
              resolve(parsed || []);
            } catch (err) {
              reject(new Error('Failed to parse response'));
            }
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

      req.end();
    });
  }

  private async executeCommand(command: MaintenanceCommandOutput): Promise<void> {
    // Mark command as retrieved
    await this.markCommandRetrieved(command.commandId);

    const handler = this.actions.get(command.action);

    if (!handler) {
      this.logger.warn(`No handler registered for action: ${command.action}`);
      await this.reportCommandResult(
        command.commandId,
        false,
        undefined,
        `No handler registered for action: ${command.action}`,
      );
      return;
    }

    const context: RecoveryContext = {
      executionId: command.commandId,
      incidentId: '', // Would be provided by the engine
      applicationId: this.config.applicationId,
      instanceId: this.config.instanceId,
      actionId: command.action,
      actionName: command.action,
      parameters: command.parameters,
      actorId: 'sdk',
    };

    // Validate parameters
    if (handler.validateParameters && !handler.validateParameters(command.parameters)) {
      this.logger.warn(`Invalid parameters for action: ${command.action}`);
      await this.reportCommandResult(
        command.commandId,
        false,
        undefined,
        'Invalid parameters',
      );
      return;
    }

    // Check preconditions
    if (handler.checkPreconditions) {
      const preconditionsMet = await handler.checkPreconditions(context);
      if (!preconditionsMet) {
        this.logger.warn(`Preconditions not met for action: ${command.action}`);
        await this.reportCommandResult(
          command.commandId,
          false,
          undefined,
          'Preconditions not met',
        );
        return;
      }
    }

    // Execute with timeout
    const result = await this.executeWithTimeout(
      () => handler.execute(context),
      this.config.commandTimeoutMs ?? 30000,
    );

    await this.reportCommandResult(
      command.commandId,
      result.success,
      result.output,
      result.errorMessage,
    );
  }

  private async markCommandRetrieved(commandId: string): Promise<void> {
    await this.postCommandResult(commandId, 'retrieve', {});
  }

  private async reportCommandResult(
    commandId: string,
    success: boolean,
    result?: Record<string, unknown>,
    errorMessage?: string,
  ): Promise<void> {
    await this.postCommandResult(commandId, 'execute', {
      result: result ?? {},
      success,
      errorMessage,
    });
  }

  private async postCommandResult(
    commandId: string,
    endpoint: string,
    body: Record<string, unknown>,
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const url = new URL(`${this.config.engineEndpoint}/api/recovery/commands/${commandId}/${endpoint}`);
      const isHttps = url.protocol === 'https:';
      const httpModule = isHttps ? https : http;

      const postData = JSON.stringify(body);
      const options: http.RequestOptions = {
        hostname: url.hostname,
        port: url.port || (isHttps ? 443 : 80),
        path: url.pathname,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(postData),
          'Authorization': `Bearer ${this.config.apiKey}`,
          'X-Application-Id': this.config.applicationId,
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
            resolve(undefined);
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

  private async executeWithTimeout<T>(
    fn: () => Promise<T>,
    timeoutMs: number,
  ): Promise<T> {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error(`Command execution timed out after ${timeoutMs}ms`));
      }, timeoutMs);
      timeout.unref?.();

      fn().then(
        (value) => {
          clearTimeout(timeout);
          resolve(value);
        },
        (err) => {
          clearTimeout(timeout);
          reject(err);
        },
      );
    });
  }

  registerAction(actionId: string, handler: RecoveryActionHandler): void {
    this.actions.set(actionId, handler);
    this.logger.log(`Registered recovery action: ${actionId}`);
  }

  unregisterAction(actionId: string): void {
    this.actions.delete(actionId);
    this.logger.log(`Unregistered recovery action: ${actionId}`);
  }
}
