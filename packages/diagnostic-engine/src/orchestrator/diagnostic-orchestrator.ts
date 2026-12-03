import {
  Injectable,
  Logger,
} from '@nestjs/common';
import {
  DiagnosticProvider,
  IncidentContext,
  DiagnosticResult,
  DiagnosticOrchestrationResult,
  DiagnosticConfidence,
  DiagnosticEvidenceItem,
  DiagnosticRecommendation,
} from '../types';

const CONFIDENCE_SCORES: Record<DiagnosticConfidence, number> = {
  low: 1,
  medium: 2,
  high: 3,
};

@Injectable()
export class DiagnosticOrchestrator {
  private readonly logger = new Logger(DiagnosticOrchestrator.name);
  private providers: DiagnosticProvider[] = [];

  registerProvider(provider: DiagnosticProvider): void {
    this.providers.push(provider);
    this.logger.log(
      `Registered diagnostic provider: ${provider.constructor.name}`,
    );
  }

  async investigate(context: IncidentContext): Promise<DiagnosticOrchestrationResult> {
    this.logger.log(
      `Starting diagnostic investigation for incident ${context.incidentId}`,
    );

    // Find all providers that support this incident
    const supportingProviders = this.providers.filter((p) =>
      p.supports(context),
    );

    this.logger.log(
      `Found ${supportingProviders.length} supporting providers for incident ${context.incidentId}`,
    );

    // Run all supporting providers in parallel
    const providerResults: DiagnosticResult[] = [];

    for (const provider of supportingProviders) {
      try {
        const result = await provider.investigate(context);
        providerResults.push(result);
      } catch (err) {
        this.logger.error(
          `Provider ${provider.constructor.name} failed: ${(err as Error).message}`,
        );
      }
    }

    // Combine results
    return this.combineResults(context, providerResults);
  }

  private combineResults(
    context: IncidentContext,
    results: DiagnosticResult[],
  ): DiagnosticOrchestrationResult {
    if (results.length === 0) {
      return {
        incidentId: context.incidentId,
        applicationId: context.applicationId,
        overallRootCause: 'No diagnostic provider could analyze this incident',
        overallConfidence: 'low',
        providerResults: [],
        allEvidence: [],
        allRecommendations: [],
        supportsAutoRemediation: false,
        investigatedAt: new Date(),
      };
    }

    // Collect all evidence and recommendations
    const allEvidence: DiagnosticEvidenceItem[] = results.flatMap(
      (r) => r.evidence,
    );

    const allRecommendations: DiagnosticRecommendation[] = results.flatMap(
      (r) => r.recommendations,
    );

    // Determine overall root cause - use the result with highest confidence
    const sortedByConfidence = [...results].sort(
      (a, b) =>
        CONFIDENCE_SCORES[b.confidence] - CONFIDENCE_SCORES[a.confidence],
    );

    const topResult = sortedByConfidence[0];
    const overallRootCause = topResult.rootCause;
    const overallConfidence = topResult.confidence;

    // Check if any result supports auto-remediation
    const supportsAutoRemediation = results.some(
      (r) => r.supportsAutoRemediation,
    );

    // Deduplicate recommendations
    const uniqueRecommendations = this.deduplicateRecommendations(
      allRecommendations,
    );

    return {
      incidentId: context.incidentId,
      applicationId: context.applicationId,
      overallRootCause,
      overallConfidence,
      providerResults: results,
      allEvidence,
      allRecommendations: uniqueRecommendations,
      supportsAutoRemediation,
      investigatedAt: new Date(),
    };
  }

  private deduplicateRecommendations(
    recommendations: DiagnosticRecommendation[],
  ): DiagnosticRecommendation[] {
    const seen = new Set<string>();
    const unique: DiagnosticRecommendation[] = [];

    for (const rec of recommendations) {
      const key = `${rec.action}:${rec.priority}`;
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(rec);
      }
    }

    // Sort by priority
    const priorityOrder: Record<string, number> = {
      critical: 4,
      high: 3,
      medium: 2,
      low: 1,
    };

    return unique.sort(
      (a, b) => priorityOrder[b.priority] - priorityOrder[a.priority],
    );
  }

  getRegisteredProviders(): string[] {
    return this.providers.map((p) => p.constructor.name);
  }
}
