import { Injectable } from '@nestjs/common';
import { TraceContext } from '../types/sdk-options';

const HEX_CHARS = '0123456789abcdef';

function generateRandomHex(length: number): string {
  let result = '';
  for (let i = 0; i < length; i++) {
    result += HEX_CHARS[Math.floor(Math.random() * 16)];
  }
  return result;
}

function generateTraceId(): string {
  return generateRandomHex(32);
}

function generateSpanId(): string {
  return generateRandomHex(16);
}

@Injectable()
export class TraceContextService {
  private currentTrace: TraceContext | null = null;

  extractFromHeader(traceparent: string): TraceContext | null {
    try {
      const parts = traceparent.split('-');
      if (parts.length !== 4) {
        return null;
      }

      const [version, traceId, spanId, traceFlags] = parts;

      if (version !== '00') {
        return null;
      }

      return {
        traceId,
        spanId,
        parentSpanId: spanId,
        traceFlags: traceFlags ?? '01',
      };
    } catch {
      return null;
    }
  }

  createRootTrace(): TraceContext {
    const traceId = generateTraceId();
    const spanId = generateSpanId();

    this.currentTrace = {
      traceId,
      spanId,
      traceFlags: '01',
    };

    return this.currentTrace;
  }

  createChildSpan(parentSpanId?: string): TraceContext {
    const traceId = this.currentTrace?.traceId ?? generateTraceId();
    const spanId = generateSpanId();

    this.currentTrace = {
      traceId,
      spanId,
      parentSpanId: parentSpanId ?? this.currentTrace?.spanId,
      traceFlags: '01',
    };

    return this.currentTrace;
  }

  getCurrentTrace(): TraceContext | null {
    return this.currentTrace;
  }

  toTraceparentHeader(context: TraceContext): string {
    return `00-${context.traceId}-${context.spanId}-${context.traceFlags}`;
  }

  toRequestHeaders(context: TraceContext): Record<string, string> {
    const headers: Record<string, string> = {
      traceparent: this.toTraceparentHeader(context),
      'x-bilet-trace-id': context.traceId,
      'x-bilet-span-id': context.spanId,
    };

    if (context.parentSpanId) {
      headers['x-bilet-parent-span-id'] = context.parentSpanId;
    }

    return headers;
  }
}
