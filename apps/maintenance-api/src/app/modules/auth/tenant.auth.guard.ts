import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  ForbiddenException,
  Logger,
} from '@nestjs/common';

export interface TenantContext {
  applicationId: string;
  instanceId?: string;
  apiKeyId: string;
  permissions: string[];
}

interface ApiKeyRecord {
  id: string;
  applicationId: string;
  keyHash: string;
  isActive: boolean;
  expiresAt: Date | null;
}

@Injectable()
export class TenantAuthGuard implements CanActivate {
  private readonly logger = new Logger(TenantAuthGuard.name);

  // In-memory API key store for development/testing
  // In production, this would query the database
  private readonly apiKeys: Map<string, ApiKeyRecord> = new Map();

  constructor() {
    // Register a default API key for development
    const defaultKeyHash = require('crypto')
      .createHash('sha256')
      .update('dev-api-key-12345')
      .digest('hex');
    this.apiKeys.set(defaultKeyHash, {
      id: 'ak-1',
      applicationId: 'app-1',
      keyHash: defaultKeyHash,
      isActive: true,
      expiresAt: null,
    });
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();

    const apiKey = this.extractApiKey(request);
    if (!apiKey) {
      throw new UnauthorizedException('Missing or invalid API key');
    }

    const apiKeyRecord = this.apiKeys.get(this.hashApiKey(apiKey));

    if (!apiKeyRecord || !apiKeyRecord.isActive) {
      throw new UnauthorizedException('Invalid or inactive API key');
    }

    // Check expiration
    if (apiKeyRecord.expiresAt && new Date() > apiKeyRecord.expiresAt) {
      throw new UnauthorizedException('API key has expired');
    }

    // Set tenant context on request
    (request as any).tenant = {
      applicationId: apiKeyRecord.applicationId,
      instanceId: (request.headers['x-instance-id'] as string) || undefined,
      apiKeyId: apiKeyRecord.id,
      permissions: this.getPermissions(),
    };

    return true;
  }

  private extractApiKey(request: any): string | undefined {
    const authHeader = request.headers?.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return undefined;
    }
    return authHeader.substring(7);
  }

  private hashApiKey(apiKey: string): string {
    return require('crypto').createHash('sha256').update(apiKey).digest('hex');
  }

  private getPermissions(): string[] {
    return [
      'applications:read',
      'applications:write',
      'incidents:read',
      'incidents:write',
      'monitoring:read',
      'recovery:read',
      'recovery:write',
      'approvals:read',
      'approvals:write',
      'diagnostics:read',
      'intelligence:read',
    ];
  }

  /**
   * Register an API key (for production use with database)
   */
  registerApiKey(keyHash: string, applicationId: string, keyId: string): void {
    this.apiKeys.set(keyHash, {
      id: keyId,
      applicationId,
      keyHash,
      isActive: true,
      expiresAt: null,
    });
  }

  /**
   * Revoke an API key
   */
  revokeApiKey(keyHash: string): void {
    this.apiKeys.delete(keyHash);
  }
}

export function TenantScope() {
  return (target: any, propertyKey: string, descriptor: PropertyDescriptor) => {
    const originalMethod = descriptor.value;
    descriptor.value = async function (...args: any[]) {
      const request = args[args.length - 1]?.req || args[0]?.req;
      if (request?.tenant) {
        args.push(request.tenant);
      }
      return originalMethod.apply(this, args);
    };
  };
}

export function RequirePermission(permission: string) {
  return (target: any, propertyKey: string, descriptor: PropertyDescriptor) => {
    const originalMethod = descriptor.value;
    descriptor.value = async function (...args: any[]) {
      const request = args[args.length - 1]?.req || args[0]?.req;
      const tenant = request?.tenant;
      if (!tenant || !tenant.permissions.includes(permission)) {
        throw new ForbiddenException(`Insufficient permissions: ${permission} required`);
      }
      return originalMethod.apply(this, args);
    };
  };
}
