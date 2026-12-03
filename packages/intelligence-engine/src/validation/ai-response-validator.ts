import {
  AIDiagnosticResponse,
  RiskLevel,
  AIConfig,
} from '../types';

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  sanitizedResponse?: AIDiagnosticResponse;
}

export class AIResponseValidator {
  private readonly config: AIConfig;

  constructor(config: AIConfig) {
    this.config = config;
  }

  validate(response: unknown): ValidationResult {
    const errors: string[] = [];

    if (!response || typeof response !== 'object') {
      return { valid: false, errors: ['Response is not an object'] };
    }

    const resp = response as any;

    // Validate summary
    if (!resp.summary || typeof resp.summary !== 'string') {
      errors.push('summary is required and must be a string');
    } else if (resp.summary.length > 2000) {
      errors.push('summary exceeds maximum length of 2000 characters');
    }

    // Validate probableCauses
    if (!Array.isArray(resp.probableCauses)) {
      errors.push('probableCauses is required and must be an array');
    } else {
      resp.probableCauses.forEach((cause: any, index: number) => {
        if (!cause || typeof cause !== 'object') {
          errors.push(`probableCauses[${index}] must be an object`);
          return;
        }
        const c = cause as any;
        if (!c.cause || typeof c.cause !== 'string') {
          errors.push(`probableCauses[${index}].cause is required and must be a string`);
        }
        if (c.confidence !== undefined && (typeof c.confidence !== 'number' || c.confidence < 0 || c.confidence > 1)) {
          errors.push(`probableCauses[${index}].confidence must be a number between 0 and 1`);
        }
        if (!Array.isArray(c.evidence)) {
          errors.push(`probableCauses[${index}].evidence must be an array`);
        } else {
          c.evidence.forEach((e: any, ei: number) => {
            if (typeof e !== 'string') {
              errors.push(`probableCauses[${index}].evidence[${ei}] must be a string`);
            }
          });
        }
      });
    }

    // Validate recommendations
    if (!Array.isArray(resp.recommendations)) {
      errors.push('recommendations is required and must be an array');
    } else {
      resp.recommendations.forEach((rec: any, index: number) => {
        if (!rec || typeof rec !== 'object') {
          errors.push(`recommendations[${index}] must be an object`);
          return;
        }
        const r = rec as any;
        if (!r.title || typeof r.title !== 'string') {
          errors.push(`recommendations[${index}].title is required and must be a string`);
        }
        if (!r.description || typeof r.description !== 'string') {
          errors.push(`recommendations[${index}].description is required and must be a string`);
        }
        if (r.risk && !['low', 'medium', 'high'].includes(r.risk as string)) {
          errors.push(`recommendations[${index}].risk must be one of: low, medium, high`);
        }
      });
    }

    // Validate requiresHumanReview
    if (resp.requiresHumanReview !== undefined && typeof resp.requiresHumanReview !== 'boolean') {
      errors.push('requiresHumanReview must be a boolean');
    }

    // Check for blocked patterns in response
    const responseStr = JSON.stringify(response);
    for (const pattern of this.config.blockedPatterns) {
      if (pattern.test(responseStr)) {
        errors.push(`Response contains blocked pattern: ${pattern}`);
      }
    }

    // Check for executable instructions (no shell commands, no code execution)
    const executablePatterns = [
      /(sudo|su\s|chmod|chown|rm\s|mv\s|cp\s|wget|curl\s.*\|\s*bash|eval\s*\(|exec\s*\(|system\s*\(|shell_exec)/gi,
      /(DROP\s+TABLE|DELETE\s+FROM|TRUNCATE|ALTER\s+TABLE)/gi,
    ];

    for (const pattern of executablePatterns) {
      if (pattern.test(responseStr)) {
        errors.push('Response contains potentially executable instructions');
        break;
      }
    }

    const valid = errors.length === 0;

    let sanitizedResponse: AIDiagnosticResponse | undefined;
    if (valid) {
      sanitizedResponse = this.sanitizeResponse(resp as AIDiagnosticResponse);
    }

    return { valid, errors, sanitizedResponse };
  }

  private sanitizeResponse(response: AIDiagnosticResponse): AIDiagnosticResponse {
    return {
      summary: this.truncateText(response.summary, 500),
      probableCauses: response.probableCauses.map((cause) => ({
        cause: this.truncateText(cause.cause, 200),
        confidence: Math.min(Math.max(cause.confidence, 0), 1),
        evidence: cause.evidence.map((e) => this.truncateText(e, 300)).slice(0, 5),
      })).slice(0, 5),
      recommendations: response.recommendations.map((rec) => ({
        title: this.truncateText(rec.title, 100),
        description: this.truncateText(rec.description, 300),
        risk: rec.risk,
      })).slice(0, 5),
      requiresHumanReview: response.requiresHumanReview,
    };
  }

  private truncateText(text: string, maxLength: number): string {
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength - 3) + '...';
  }

  requiresHumanReview(
    response: AIDiagnosticResponse,
    incidentSeverity: string,
  ): boolean {
    // Always require human review for critical incidents
    if (incidentSeverity === 'critical') return true;

    // Require human review if AI says so
    if (response.requiresHumanReview) return true;

    // Require human review if confidence is low
    const avgConfidence =
      response.probableCauses.reduce((sum, c) => sum + c.confidence, 0) /
      Math.max(response.probableCauses.length, 1);
    if (avgConfidence < 0.6) return true;

    // Require human review for high-risk recommendations
    const hasHighRisk = response.recommendations.some((r) => r.risk === 'high');
    if (hasHighRisk) return true;

    return this.config.requireHumanReview;
  }
}
