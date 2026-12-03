import * as crypto from 'node:crypto';

export interface FingerprintOptions {
  includeMessage: boolean;
  includeStackTrace: boolean;
  includeEndpoint: boolean;
  maxMessageLength: number;
}

export const DEFAULT_FINGERPRINT_OPTIONS: FingerprintOptions = {
  includeMessage: true,
  includeStackTrace: false,
  includeEndpoint: true,
  maxMessageLength: 200,
};

export class ErrorFingerprinter {
  private readonly options: FingerprintOptions;

  constructor(options: Partial<FingerprintOptions> = {}) {
    this.options = { ...DEFAULT_FINGERPRINT_OPTIONS, ...options };
  }

  generate(input: {
    errorName?: string;
    errorMessage?: string;
    errorStack?: string;
    method?: string;
    url?: string;
    statusCode?: number;
    eventType?: string;
  }): string {
    const parts: string[] = [];

    // Event type is always included
    parts.push(`event:${input.eventType ?? 'unknown'}`);

    // Error name
    if (input.errorName) {
      parts.push(`error:${input.errorName}`);
    }

    // Error message (truncated)
    if (this.options.includeMessage && input.errorMessage) {
      const truncated = input.errorMessage.substring(0, this.options.maxMessageLength);
      parts.push(`msg:${truncated}`);
    }

    // Stack trace (first few lines only, normalized)
    if (this.options.includeStackTrace && input.errorStack) {
      const lines = input.errorStack.split('\n').slice(0, 3);
      parts.push(`stack:${lines.join('|')}`);
    }

    // Endpoint info
    if (this.options.includeEndpoint) {
      if (input.method) {
        parts.push(`method:${input.method}`);
      }
      if (input.url) {
        // Normalize URL by removing query params and IDs
        const normalizedUrl = this.normalizeUrl(input.url);
        parts.push(`url:${normalizedUrl}`);
      }
      if (input.statusCode) {
        parts.push(`status:${input.statusCode}`);
      }
    }

    const combined = parts.join('|');
    return crypto.createHash('sha256').update(combined).digest('hex').substring(0, 32);
  }

  private normalizeUrl(url: string): string {
    try {
      const urlObj = new URL(url);
      // Replace path segments that look like IDs with a placeholder
      const pathParts = urlObj.pathname.split('/').map((part) => {
        // Match UUIDs, numeric IDs, hex strings
        if (/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(part)) {
          return '{id}';
        }
        if (/^\d+$/.test(part)) {
          return '{id}';
        }
        if (/^[0-9a-fA-F]{24}$/.test(part)) {
          return '{id}';
        }
        return part;
      });
      return `${urlObj.pathname.split('/').slice(0, -1).join('/')}/{*}`;
    } catch {
      // If not a valid URL, return as-is with IDs replaced
      return url.replace(/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/g, '{id}')
        .replace(/\/\d+/g, '/{id}');
    }
  }
}
