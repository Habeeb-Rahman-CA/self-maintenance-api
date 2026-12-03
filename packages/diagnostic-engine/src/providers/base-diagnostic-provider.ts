import {
  DiagnosticProvider,
  IncidentContext,
  DiagnosticResult,
  DiagnosticEvidenceItem,
  DiagnosticRecommendation,
  DiagnosticCategory,
  DiagnosticConfidence,
} from '../types';

export abstract class BaseDiagnosticProvider implements DiagnosticProvider {
  abstract readonly category: DiagnosticCategory;
  abstract readonly name: string;

  supports(context: IncidentContext): boolean {
    return this.evaluateSupports(context);
  }

  abstract evaluateSupports(context: IncidentContext): boolean;

  abstract investigate(context: IncidentContext): Promise<DiagnosticResult>;

  protected buildResult(
    rootCause: string,
    confidence: DiagnosticConfidence,
    evidence: DiagnosticEvidenceItem[],
    recommendations: DiagnosticRecommendation[],
    supportsAutoRemediation: boolean = false,
  ): DiagnosticResult {
    return {
      category: this.category,
      rootCause,
      confidence,
      evidence,
      recommendations,
      supportsAutoRemediation,
    };
  }

  protected createEvidence(
    source: string,
    title: string,
    data: Record<string, unknown>,
    description?: string,
    severity: 'low' | 'medium' | 'high' | 'critical' = 'medium',
  ): DiagnosticEvidenceItem {
    return {
      source,
      title,
      description,
      severity,
      data,
    };
  }

  protected createRecommendation(
    action: string,
    description: string,
    priority: 'low' | 'medium' | 'high' | 'critical' = 'medium',
    automated: boolean = false,
  ): DiagnosticRecommendation {
    return {
      action,
      description,
      priority,
      automated,
    };
  }
}
