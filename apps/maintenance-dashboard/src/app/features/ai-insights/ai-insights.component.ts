import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ApiService } from '../../core/services/api.service';
import { StatusBadgeComponent } from '../../shared/components/status-badge.component';

@Component({
  selector: 'app-ai-insights',
  standalone: true,
  imports: [CommonModule, StatusBadgeComponent],
  template: `
    <div class="page-container">
      <div class="page-header">
        <h1 class="page-title">AI Insights</h1>
        <p class="page-subtitle">AI-powered diagnosis and recommendations</p>
      </div>

      <div class="action-bar">
        <button class="btn-primary" (click)="runDiagnosis()">Run AI Diagnosis</button>
      </div>

      <div *ngIf="loading" class="loading-container">
        <app-loading-spinner message="Running AI diagnosis..."></app-loading-spinner>
      </div>

      <div *ngIf="!loading && diagnosis" class="content-card">
        <div class="diagnosis-header">
          <h3 class="diagnosis-title">Diagnosis for Incident {{ diagnosis.incidentId }}</h3>
          <span class="confidence-badge" [class]="'confidence-' + Math.round(diagnosis.confidence * 100)">
            Confidence: {{ (diagnosis.confidence * 100).toFixed(0) }}%
          </span>
        </div>

        <div class="diagnosis-summary">
          <strong>Summary:</strong> {{ diagnosis.summary }}
        </div>

        <div class="diagnosis-section">
          <h4>Probable Causes</h4>
          <div class="cause-list">
            <div *ngFor="let cause of diagnosis.causes" class="cause-item">
              <div class="cause-title">{{ cause.cause }}</div>
              <div class="cause-confidence">{{ (cause.confidence * 100).toFixed(0) }}% confidence</div>
              <div class="cause-evidence">
                <strong>Evidence:</strong>
                <ul>
                  <li *ngFor="let e of cause.evidence">{{ e }}</li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        <div class="diagnosis-section">
          <h4>Recommendations</h4>
          <div class="recommendation-list">
            <div *ngFor="let rec of diagnosis.recommendations" class="recommendation-item">
              <div class="rec-title">{{ rec.title }}</div>
              <div class="rec-description">{{ rec.description }}</div>
              <span class="rec-risk" [class]="'risk-' + rec.risk">{{ rec.risk }}</span>
            </div>
          </div>
        </div>

        <div *ngIf="diagnosis.requiresHumanReview" class="human-review">
          <span class="review-badge">⚠ Requires Human Review</span>
        </div>
      </div>

      <div *ngIf="!loading && !diagnosis" class="content-card">
        <p class="empty-state">No AI diagnosis available. Run diagnosis on an incident to see AI-powered insights.</p>
      </div>
    </div>
  `,
  styles: [`
    .page-container {
      max-width: 1400px;
      margin: 0 auto;
    }
    .page-header {
      margin-bottom: 24px;
    }
    .page-title {
      font-size: 24px;
      font-weight: 700;
      color: #1a1a2e;
      margin-bottom: 4px;
    }
    .page-subtitle {
      font-size: 14px;
      color: #6b7280;
    }
    .action-bar {
      margin-bottom: 24px;
    }
    .btn-primary {
      padding: 8px 16px;
      background: #1a73e8;
      color: #ffffff;
      border: none;
      border-radius: 6px;
      font-size: 13px;
      font-weight: 500;
      cursor: pointer;
    }
    .btn-primary:hover {
      background: #1557b0;
    }
    .loading-container {
      display: flex;
      justify-content: center;
      padding: 40px;
    }
    .content-card {
      background: #ffffff;
      border: 1px solid #e1e4e8;
      border-radius: 12px;
      padding: 24px;
    }
    .diagnosis-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 16px;
    }
    .diagnosis-title {
      font-size: 18px;
      font-weight: 600;
      color: #1a1a2e;
      margin: 0;
    }
    .confidence-badge {
      padding: 6px 12px;
      border-radius: 20px;
      font-size: 12px;
      font-weight: 600;
    }
    .confidence-high { background: #d4edda; color: #155724; }
    .confidence-medium { background: #fff3cd; color: #856404; }
    .confidence-low { background: #f8d7da; color: #721c24; }
    .diagnosis-summary {
      background: #f8f9fa;
      border-left: 4px solid #1a73e8;
      padding: 16px;
      margin-bottom: 24px;
      border-radius: 4px;
    }
    .diagnosis-section {
      margin-bottom: 24px;
    }
    .diagnosis-section h4 {
      font-size: 16px;
      font-weight: 600;
      color: #1a1a2e;
      margin-bottom: 12px;
    }
    .cause-list, .recommendation-list {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .cause-item {
      border: 1px solid #e1e4e8;
      border-radius: 8px;
      padding: 16px;
      background: #fafbfc;
    }
    .cause-title {
      font-weight: 600;
      color: #1a1a2e;
      margin-bottom: 4px;
    }
    .cause-confidence {
      font-size: 12px;
      color: #6b7280;
      margin-bottom: 8px;
    }
    .cause-evidence {
      font-size: 13px;
      color: #374151;
    }
    .cause-evidence ul {
      margin: 4px 0 0 16px;
      padding: 0;
    }
    .cause-evidence li {
      margin-bottom: 4px;
    }
    .recommendation-item {
      border: 1px solid #e1e4e8;
      border-radius: 8px;
      padding: 16px;
      background: #ffffff;
    }
    .rec-title {
      font-weight: 600;
      color: #1a1a2e;
      margin-bottom: 4px;
    }
    .rec-description {
      font-size: 13px;
      color: #374151;
      margin-bottom: 8px;
    }
    .rec-risk {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 4px;
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
    }
    .risk-low { background: #d4edda; color: #155724; }
    .risk-medium { background: #fff3cd; color: #856404; }
    .risk-high { background: #f8d7da; color: #721c24; }
    .human-review {
      margin-top: 16px;
      padding: 12px;
      background: #fff3cd;
      border-radius: 6px;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .review-badge {
      font-size: 12px;
      font-weight: 600;
      color: #856404;
    }
    .empty-state {
      color: #6b7280;
      font-size: 14px;
      text-align: center;
      padding: 40px;
    }
  `],
})
export class AiInsightsComponent implements OnInit {
  private api = inject(ApiService);

  diagnosis: any = null;
  loading = false;

  ngOnInit(): void {}

  runDiagnosis(): void {
    this.loading = true;
    this.api.aiDiagnose('incident-1').subscribe({
      next: (result: any) => {
        this.diagnosis = result;
        this.loading = false;
      },
      error: () => {
        this.loading = false;
      },
    });
  }
}
