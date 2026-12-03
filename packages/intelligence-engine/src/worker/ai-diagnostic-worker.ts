import { Injectable, Logger } from '@nestjs/common';
import {
  AIContext,
  AIConfig,
  AIProvider,
  AIStatus,
  AIDiagnosticResponse,
  DEFAULT_AI_CONFIG,
} from '../types';
import { AIContextManager } from '../context/ai-context-manager';
import { AIResponseValidator } from '../validation/ai-response-validator';

declare const fetch: any;

interface AIModelResponse {
  summary: string;
  probable_causes?: Array<{
    cause: string;
    confidence: number;
    evidence: string[];
  }>;
  recommendations?: Array<{
    title: string;
    description: string;
    risk: string;
  }>;
  requires_human_review?: boolean;
}

@Injectable()
export class AIDiagnosticWorker {
  private readonly logger = new Logger(AIDiagnosticWorker.name);
  private readonly config: AIConfig;
  private readonly contextManager: AIContextManager;
  private readonly validator: AIResponseValidator;

  constructor(config: Partial<AIConfig> = {}) {
    this.config = { ...DEFAULT_AI_CONFIG, ...config };
    this.contextManager = new AIContextManager(this.config);
    this.validator = new AIResponseValidator(this.config);
  }

  async diagnose(
    context: AIContext,
  ): Promise<{
    success: boolean;
    response?: AIDiagnosticResponse;
    usage?: {
      promptTokens: number;
      completionTokens: number;
      totalTokens: number;
      estimatedCost: number;
    };
    error?: string;
  }> {
    try {
      // Check cache first
      if (this.config.enableCache) {
        const cacheKey = this.contextManager.generateCacheKey(context);
        // In production, this would check Redis or database cache
        this.logger.log(`Checking cache for key: ${cacheKey}`);
      }

      // Truncate context if too large
      const truncatedContext = this.contextManager.truncateContext(
        context,
        this.config.maxContextSize,
      );

      // Build prompt
      const prompt = this.buildPrompt(truncatedContext);

      // Call AI model
      const modelResponse = await this.callAIModel(prompt);

      // Parse response
      const parsed = this.parseModelResponse(modelResponse);

      // Validate response
      const validation = this.validator.validate(parsed);
      if (!validation.valid) {
        this.logger.warn(
          `AI response validation failed: ${validation.errors.join(', ')}`,
        );
        return {
          success: false,
          error: `Validation failed: ${validation.errors.join(', ')}`,
        };
      }

      // Determine if human review is required
      const requiresReview = this.validator.requiresHumanReview(
        validation.sanitizedResponse!,
        context.severity,
      );

      const finalResponse: AIDiagnosticResponse = {
        ...validation.sanitizedResponse!,
        requiresHumanReview: requiresReview,
      };

      // Estimate token usage
      const promptTokens = this.estimateTokens(prompt);
      const completionTokens = this.estimateTokens(JSON.stringify(modelResponse));
      const totalTokens = promptTokens + completionTokens;
      const estimatedCost = this.estimateCost(totalTokens, this.config.provider);

      this.logger.log(
        `AI diagnosis completed for incident ${context.incidentId}: confidence=${finalResponse.probableCauses[0]?.confidence}`,
      );

      return {
        success: true,
        response: finalResponse,
        usage: {
          promptTokens,
          completionTokens,
          totalTokens,
          estimatedCost,
        },
      };
    } catch (err) {
      this.logger.error(`AI diagnosis failed: ${(err as Error).message}`);
      return {
        success: false,
        error: (err as Error).message,
      };
    }
  }

  private buildPrompt(context: AIContext): string {
    const lines: string[] = [];

    lines.push('You are an expert SRE and diagnostic assistant.');
    lines.push('Analyze the following incident and provide a structured diagnosis.');
    lines.push('');
    lines.push('=== INCIDENT ===');
    lines.push(`ID: ${context.incidentId}`);
    lines.push(`Application: ${context.applicationId}`);
    lines.push(`Instance: ${context.instanceId ?? 'unknown'}`);
    lines.push(`Title: ${context.title}`);
    lines.push(`Description: ${context.description ?? 'N/A'}`);
    lines.push(`Severity: ${context.severity}`);
    lines.push(`Status: ${context.status}`);
    lines.push(`First seen: ${context.firstSeenAt.toISOString()}`);
    lines.push(`Last seen: ${context.lastSeenAt.toISOString()}`);
    lines.push(`Occurrence count: ${context.occurrenceCount}`);
    if (context.traceId) lines.push(`Trace ID: ${context.traceId}`);
    if (context.fingerprint) lines.push(`Fingerprint: ${context.fingerprint}`);
    lines.push('');

    lines.push('=== RECENT EVENTS ===');
    if (context.recentEvents.length === 0) {
      lines.push('No recent events');
    } else {
      for (const event of context.recentEvents.slice(0, 20)) {
        lines.push(`- [${event.eventType}] ${event.title} (${event.timestamp.toISOString()})`);
        if (event.data) {
          const dataStr = JSON.stringify(event.data).substring(0, 200);
          lines.push(`  Data: ${dataStr}`);
        }
      }
    }
    lines.push('');

    lines.push('=== METRICS ===');
    if (context.recentMetrics?.length === 0) {
      lines.push('No metrics available');
    } else {
      for (const metric of context.recentMetrics!.slice(0, 20)) {
        lines.push(`- ${metric.metricName}: ${metric.value} (${metric.timestamp.toISOString()})`);
      }
    }
    lines.push('');

    lines.push('=== TRACES ===');
    if (context.relatedTraces?.length === 0) {
      lines.push('No traces available');
    } else {
      for (const trace of context.relatedTraces!.slice(0, 10)) {
        lines.push(`- Trace: ${trace.traceId}, Span: ${trace.spanId ?? 'root'}, Event: ${trace.eventType}`);
        lines.push(`  ${trace.title} (${trace.timestamp.toISOString()})`);
      }
    }
    lines.push('');

    lines.push('=== RELATED INCIDENTS ===');
    if (context.relatedIncidents?.length === 0) {
      lines.push('No related incidents');
    } else {
      for (const inc of context.relatedIncidents!.slice(0, 5)) {
        lines.push(`- ${inc.incidentId}: ${inc.title} (${inc.status}, ${inc.severity}, similarity: ${inc.similarity})`);
      }
    }
    lines.push('');

    lines.push('=== RECENT DEPLOYMENTS ===');
    if (context.recentDeployments?.length === 0) {
      lines.push('No recent deployments');
    } else {
      for (const dep of context.recentDeployments!.slice(0, 5)) {
        lines.push(`- ${dep.version} deployed at ${dep.deployedAt.toISOString()} by ${dep.author ?? 'unknown'}`);
      }
    }
    lines.push('');

    lines.push('=== INFRASTRUCTURE HEALTH ===');
    if (context.infrastructureHealth?.length === 0) {
      lines.push('No infrastructure health data');
    } else {
      for (const comp of context.infrastructureHealth!.slice(0, 10)) {
        lines.push(`- ${comp.component}: ${comp.status}`);
      }
    }
    lines.push('');

    lines.push('=== INSTRUCTIONS ===');
    lines.push('Based on the above incident data, provide a diagnosis in the following JSON format:');
    lines.push('{');
    lines.push('  "summary": "Brief summary of what likely happened",');
    lines.push('  "probableCauses": [');
    lines.push('    { "cause": "root cause description", "confidence": 0.8, "evidence": ["evidence1", "evidence2"] }');
    lines.push('  ],');
    lines.push('  "recommendations": [');
    lines.push('    { "title": "Action title", "description": "What to do", "risk": "low|medium|high" }');
    lines.push('  ],');
    lines.push('  "requiresHumanReview": true|false');
    lines.push('}');
    lines.push('');
    lines.push('Rules:');
    lines.push('- Do NOT include executable commands, shell scripts, or code to run');
    lines.push('- Do NOT include secrets, passwords, tokens, or credentials');
    lines.push('- Confidence must be between 0 and 1');
    lines.push('- Risk must be one of: low, medium, high');
    lines.push('- Be concise and actionable');

    return lines.join('\n');
  }

  private async callAIModel(prompt: string): Promise<AIModelResponse> {
    switch (this.config.provider) {
      case 'ollama':
        return this.callOllama(prompt);
      case 'openai':
        return this.callOpenAI(prompt);
      case 'anthropic':
        return this.callAnthropic(prompt);
      case 'local':
        return this.callLocal(prompt);
      default:
        return this.callOllama(prompt);
    }
  }

  private async callOllama(prompt: string): Promise<AIModelResponse> {
    const endpoint = this.config.endpoint ?? 'http://localhost:11434';
    const model = this.config.model;

    const response = await fetch(`${endpoint}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        prompt,
        stream: false,
        options: {
          temperature: this.config.temperature,
          num_predict: this.config.maxTokens,
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Ollama API error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    return this.parseTextResponse(data.response ?? '');
  }

  private async callOpenAI(prompt: string): Promise<AIModelResponse> {
    const endpoint = this.config.endpoint ?? 'https://api.openai.com/v1/chat/completions';
    const model = this.config.model;
    const apiKey = this.config.apiKey;

    if (!apiKey) {
      throw new Error('OpenAI API key not configured');
    }

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [{ role: 'user', content: prompt }],
        temperature: this.config.temperature,
        max_tokens: this.config.maxTokens,
      }),
    });

    if (!response.ok) {
      throw new Error(`OpenAI API error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content ?? '';
    return this.parseTextResponse(content);
  }

  private async callAnthropic(prompt: string): Promise<AIModelResponse> {
    const endpoint = this.config.endpoint ?? 'https://api.anthropic.com/v1/messages';
    const model = this.config.model;
    const apiKey = this.config.apiKey;

    if (!apiKey) {
      throw new Error('Anthropic API key not configured');
    }

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: this.config.maxTokens,
        temperature: this.config.temperature,
        messages: [{ role: 'user', content: prompt }],
      }),
    });

    if (!response.ok) {
      throw new Error(`Anthropic API error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    const content = data.content?.[0]?.text ?? '';
    return this.parseTextResponse(content);
  }

  private async callLocal(prompt: string): Promise<AIModelResponse> {
    // Local model fallback - returns a structured response based on heuristics
    this.logger.warn('Using local heuristic diagnosis (no AI model available)');
    return {
      summary: 'Automated diagnosis based on available signals',
      probable_causes: [
        {
          cause: 'Insufficient data for AI diagnosis - manual investigation required',
          confidence: 0.3,
          evidence: ['No AI model configured for diagnosis'],
        },
      ],
      recommendations: [
        {
          title: 'Manual investigation',
          description: 'Review incident details, metrics, and traces manually',
          risk: 'low',
        },
      ],
      requires_human_review: true,
    };
  }

  private parseTextResponse(text: string): AIModelResponse {
    try {
      // Try to extract JSON from the response
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return {
          summary: parsed.summary ?? 'No summary provided',
          probable_causes: parsed.probableCauses ?? parsed.probable_causes ?? [],
          recommendations: parsed.recommendations ?? [],
          requires_human_review: parsed.requiresHumanReview ?? parsed.requires_human_review ?? true,
        };
      }

      // Fallback: treat entire response as summary
      return {
        summary: text.substring(0, 500),
        probable_causes: [],
        recommendations: [],
        requires_human_review: true,
      };
    } catch {
      return {
        summary: text.substring(0, 500),
        probable_causes: [],
        recommendations: [],
        requires_human_review: true,
      };
    }
  }

  private parseModelResponse(response: AIModelResponse): unknown {
    return {
      summary: response.summary,
      probableCauses: (response.probable_causes ?? []).map((c) => ({
        cause: c.cause,
        confidence: c.confidence,
        evidence: c.evidence,
      })),
      recommendations: (response.recommendations ?? []).map((r) => ({
        title: r.title,
        description: r.description,
        risk: r.risk as 'low' | 'medium' | 'high',
      })),
      requiresHumanReview: response.requires_human_review ?? true,
    };
  }

  private estimateTokens(text: string): number {
    // Rough estimate: 1 token ≈ 4 characters
    return Math.ceil(text.length / 4);
  }

  private estimateCost(tokens: number, provider: AIProvider): number {
    // Rough cost estimates per 1K tokens (input + output averaged)
    const rates: Record<AIProvider, number> = {
      ollama: 0, // local, free
      openai: 0.002,
      anthropic: 0.008,
      local: 0,
    };
    const rate = rates[provider] ?? 0;
    return (tokens / 1000) * rate;
  }
}
