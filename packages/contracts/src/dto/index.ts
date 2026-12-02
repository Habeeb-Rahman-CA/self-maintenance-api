export interface RegisterApplicationRequest {
  name: string;
  description?: string;
  environment: string;
  metadata?: Record<string, unknown>;
}

export interface RegisterApplicationResponse {
  applicationId: string;
  apiKey: string;
  sdkConfig: {
    endpoint: string;
    applicationId: string;
    instanceId?: string;
    heartbeatIntervalSeconds: number;
  };
}

export interface RegisterInstanceRequest {
  applicationId: string;
  instanceId: string;
  hostname?: string;
  metadata?: Record<string, unknown>;
}

export interface RegisterInstanceResponse {
  instanceId: string;
  status: 'active' | 'inactive';
}

export interface HeartbeatRequest {
  applicationId: string;
  instanceId: string;
  timestamp: string;
}

export interface HeartbeatResponse {
  status: 'ok';
  nextHeartbeatInSeconds: number;
}

export interface RecoveryCommandRequest {
  incidentId: string;
  action: 'restart_pool' | 'clear_cache' | 'reconnect_db' | 'custom';
  parameters?: Record<string, unknown>;
  expiresAt: string;
}

export interface RecoveryCommandResponse {
  commandId: string;
  status: 'pending' | 'executed' | 'failed' | 'expired';
}
