export type ContractVersion = 'v1';

export const CONTRACT_VERSION: ContractVersion = 'v1';

export interface ContractHeader {
  version: ContractVersion;
  timestamp: string;
  requestId: string;
}

export interface ContractResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
  timestamp: string;
  requestId: string;
}

export interface ErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown>;
  };
  timestamp: string;
  requestId: string;
}
