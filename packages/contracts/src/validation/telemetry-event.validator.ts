export interface ValidationError {
  field: string;
  code: string;
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
}

export function validateTelemetryEvent(
  event: unknown,
): ValidationResult {
  const errors: ValidationError[] = [];

  if (!event || typeof event !== 'object') {
    return {
      valid: false,
      errors: [{ field: 'root', code: 'invalid_type', message: 'Event must be an object' }],
    };
  }

  const e = event as Record<string, unknown>;

  if (!e['applicationId'] || typeof e['applicationId'] !== 'string') {
    errors.push({
      field: 'applicationId',
      code: 'missing_or_invalid',
      message: 'applicationId is required and must be a string',
    });
  }

  if (!e['instanceId'] || typeof e['instanceId'] !== 'string') {
    errors.push({
      field: 'instanceId',
      code: 'missing_or_invalid',
      message: 'instanceId is required and must be a string',
    });
  }

  const validEventTypes = [
    'http_request',
    'http_error',
    'exception',
    'health_check',
    'runtime_metric',
  ];
  if (
    !e['eventType'] ||
    typeof e['eventType'] !== 'string' ||
    !validEventTypes.includes(e['eventType'] as string)
  ) {
    errors.push({
      field: 'eventType',
      code: 'missing_or_invalid',
      message: `eventType must be one of: ${validEventTypes.join(', ')}`,
    });
  }

  if (!e['timestamp'] || typeof e['timestamp'] !== 'string') {
    errors.push({
      field: 'timestamp',
      code: 'missing_or_invalid',
      message: 'timestamp is required and must be a string (ISO 8601)',
    });
  } else {
    const parsed = Date.parse(e['timestamp'] as string);
    if (isNaN(parsed)) {
      errors.push({
        field: 'timestamp',
        code: 'invalid_format',
        message: 'timestamp must be a valid ISO 8601 date string',
      });
    }
  }

  if (
    e['data'] !== undefined &&
    (typeof e['data'] !== 'object' || e['data'] === null || Array.isArray(e['data']))
  ) {
    errors.push({
      field: 'data',
      code: 'invalid_type',
      message: 'data must be an object',
    });
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

export function validateTelemetryBatch(
  batch: unknown,
): ValidationResult {
  const errors: ValidationError[] = [];

  if (!batch || typeof batch !== 'object') {
    return {
      valid: false,
      errors: [{ field: 'root', code: 'invalid_type', message: 'Batch must be an object' }],
    };
  }

  const b = batch as Record<string, unknown>;

  if (!b['version'] || b['version'] !== 'v1') {
    errors.push({
      field: 'version',
      code: 'unsupported_version',
      message: 'Only contract version v1 is supported',
    });
  }

  if (!b['applicationId'] || typeof b['applicationId'] !== 'string') {
    errors.push({
      field: 'applicationId',
      code: 'missing_or_invalid',
      message: 'applicationId is required and must be a string',
    });
  }

  if (!b['instanceId'] || typeof b['instanceId'] !== 'string') {
    errors.push({
      field: 'instanceId',
      code: 'missing_or_invalid',
      message: 'instanceId is required and must be a string',
    });
  }

  if (!Array.isArray(b['events'])) {
    errors.push({
      field: 'events',
      code: 'missing_or_invalid',
      message: 'events must be an array',
    });
    return { valid: false, errors };
  }

  const events = b['events'] as unknown[];
  events.forEach((event, index) => {
    const eventValidation = validateTelemetryEvent(event);
    if (!eventValidation.valid) {
      eventValidation.errors.forEach((err) => {
        errors.push({
          field: `events[${index}].${err.field}`,
          code: err.code,
          message: err.message,
        });
      });
    }
  });

  return {
    valid: errors.length === 0,
    errors,
  };
}
